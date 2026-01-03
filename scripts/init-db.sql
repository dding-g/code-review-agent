-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Code embeddings table
CREATE TABLE IF NOT EXISTS code_embeddings (
    id SERIAL PRIMARY KEY,
    chunk_id VARCHAR(255) UNIQUE NOT NULL,
    filepath VARCHAR(500) NOT NULL,
    chunk_type VARCHAR(50) NOT NULL,
    name VARCHAR(255),
    content TEXT NOT NULL,
    start_line INTEGER,
    end_line INTEGER,
    language VARCHAR(50) DEFAULT 'typescript',
    metadata JSONB DEFAULT '{}',
    embedding vector(1536),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Vector similarity search index (IVFFlat for large datasets)
CREATE INDEX IF NOT EXISTS idx_embeddings_vector
    ON code_embeddings
    USING ivfflat (embedding vector_cosine_ops)
    WITH (lists = 100);

-- Metadata indexes for filtering
CREATE INDEX IF NOT EXISTS idx_embeddings_filepath ON code_embeddings(filepath);
CREATE INDEX IF NOT EXISTS idx_embeddings_chunk_type ON code_embeddings(chunk_type);
CREATE INDEX IF NOT EXISTS idx_embeddings_language ON code_embeddings(language);
CREATE INDEX IF NOT EXISTS idx_embeddings_name ON code_embeddings(name);

-- Full-text search index on content
CREATE INDEX IF NOT EXISTS idx_embeddings_content_fts
    ON code_embeddings
    USING gin(to_tsvector('english', content));

-- Repository metadata table (for incremental updates)
CREATE TABLE IF NOT EXISTS repo_metadata (
    id SERIAL PRIMARY KEY,
    repo_identifier VARCHAR(255) UNIQUE NOT NULL,  -- e.g., "owner/repo" or local path
    last_commit_sha VARCHAR(40),
    last_indexed_at TIMESTAMP WITH TIME ZONE,
    total_files INTEGER DEFAULT 0,
    total_chunks INTEGER DEFAULT 0,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- File tracking for incremental updates
CREATE TABLE IF NOT EXISTS indexed_files (
    id SERIAL PRIMARY KEY,
    repo_id INTEGER REFERENCES repo_metadata(id) ON DELETE CASCADE,
    filepath VARCHAR(500) NOT NULL,
    file_sha VARCHAR(40),  -- Git SHA or content hash
    chunk_count INTEGER DEFAULT 0,
    indexed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(repo_id, filepath)
);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for updated_at
CREATE TRIGGER update_code_embeddings_updated_at
    BEFORE UPDATE ON code_embeddings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_repo_metadata_updated_at
    BEFORE UPDATE ON repo_metadata
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Helper function for similarity search
CREATE OR REPLACE FUNCTION search_similar_code(
    query_embedding vector(1536),
    match_count INTEGER DEFAULT 5,
    min_similarity FLOAT DEFAULT 0.5,
    filter_type VARCHAR DEFAULT NULL,
    filter_language VARCHAR DEFAULT NULL,
    filter_path_pattern VARCHAR DEFAULT NULL
)
RETURNS TABLE (
    chunk_id VARCHAR,
    filepath VARCHAR,
    chunk_type VARCHAR,
    name VARCHAR,
    content TEXT,
    start_line INTEGER,
    end_line INTEGER,
    language VARCHAR,
    metadata JSONB,
    similarity FLOAT
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        ce.chunk_id,
        ce.filepath,
        ce.chunk_type,
        ce.name,
        ce.content,
        ce.start_line,
        ce.end_line,
        ce.language,
        ce.metadata,
        1 - (ce.embedding <=> query_embedding) AS similarity
    FROM code_embeddings ce
    WHERE
        (filter_type IS NULL OR ce.chunk_type = filter_type)
        AND (filter_language IS NULL OR ce.language = filter_language)
        AND (filter_path_pattern IS NULL OR ce.filepath LIKE filter_path_pattern)
        AND (1 - (ce.embedding <=> query_embedding)) >= min_similarity
    ORDER BY ce.embedding <=> query_embedding
    LIMIT match_count;
END;
$$ LANGUAGE plpgsql;

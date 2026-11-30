-- 生产实测：1,675 条 1,024 维 chunk 的顺序扫描 + top-N 排序约 399ms。
-- 使用与现有 `<->`（L2）算子一致的 HNSW 索引，保持排序语义不变。
CREATE INDEX IF NOT EXISTS "DocumentChunk_embedding_hnsw_idx"
  ON "DocumentChunk"
  USING hnsw (embedding vector_l2_ops)
  WITH (m = 16, ef_construction = 64);

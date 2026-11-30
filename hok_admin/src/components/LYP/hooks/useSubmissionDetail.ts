// src/components/LYP/hooks/useSubmissionDetail.ts

import { useState, useEffect, useCallback } from "react";
import { Submission } from "../types/submission.types";
import { submissionService } from "../services/submissionService";
import { useSubmissions } from "./useSubmissions";

export const useSubmissionDetail = (submissionId: string) => {
  const [submission, setSubmission] = useState<Submission | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [allIds, setAllIds] = useState<string[]>([]);

  const { submissions, refreshSubmissions } = useSubmissions();

  const fetchSubmission = useCallback(
    async (options?: { silent?: boolean }) => {
      const silent = Boolean(options?.silent);
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const data = await submissionService.getSubmissionById(submissionId);
        setSubmission(data);
        setError(null);
      } catch (err) {
        if (!silent) {
          setError(
            err instanceof Error ? err.message : "Failed to fetch submission",
          );
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [submissionId],
  );

  useEffect(() => {
    const ids = submissions.map((s) => s.subid);
    setAllIds(ids);
    const index = ids.indexOf(submissionId);
    setCurrentIndex(index >= 0 ? index + 1 : 1);
    setTotalCount(ids.length || 1);
  }, [submissions, submissionId]);

  const refreshSubmission = useCallback(() => {
    fetchSubmission({ silent: true });
    refreshSubmissions();
  }, [fetchSubmission, refreshSubmissions]);

  const patchSubmissionLocal = useCallback((patch: Partial<Submission>) => {
    setSubmission((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  useEffect(() => {
    fetchSubmission();
  }, [fetchSubmission]);

  const goPrev = useCallback(() => {
    if (currentIndex <= 1) return;
    const prevId = allIds[currentIndex - 2];
    if (prevId) {
      window.location.href = `/lyp/${prevId}`;
    }
  }, [currentIndex, allIds]);

  const goNext = useCallback(() => {
    if (currentIndex >= totalCount) return;
    const nextId = allIds[currentIndex];
    if (nextId) {
      window.location.href = `/lyp/${nextId}`;
    }
  }, [currentIndex, totalCount, allIds]);

  const hasPrev = currentIndex > 1;
  const hasNext = currentIndex < totalCount;

  return {
    submission,
    loading,
    error,
    refreshSubmission,
    patchSubmissionLocal,
    goPrev,
    goNext,
    hasPrev,
    hasNext,
    currentIndex,
    totalCount,
  };
};

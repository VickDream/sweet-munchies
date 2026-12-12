import { useEffect, useState } from "react";
import { SHEET_REFRESH_INTERVAL } from "../config/business.js";
import { fetchMenu } from "../services/sheetsService.ts";

export function useMenu() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let disposed = false;
    let refreshInProgress = false;
    let timeoutId;
    let controller;

    const refresh = async () => {
      if (disposed || refreshInProgress) return;
      refreshInProgress = true;
      controller = new AbortController();

      try {
        const menu = await fetchMenu(controller.signal);
        if (!disposed) {
          setData(menu);
          setError(null);
        }
      } catch (cause) {
        if (!disposed && cause?.name !== "AbortError") {
          setError(
            cause instanceof Error ? cause.message : "Error al cargar el menú.",
          );
        }
      } finally {
        refreshInProgress = false;
        if (!disposed) {
          timeoutId = window.setTimeout(refresh, SHEET_REFRESH_INTERVAL);
        }
      }
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState !== "visible") return;
      window.clearTimeout(timeoutId);
      refresh();
    };

    document.addEventListener("visibilitychange", refreshWhenVisible);
    window.addEventListener("focus", refreshWhenVisible);
    window.addEventListener("online", refreshWhenVisible);
    refresh();

    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.removeEventListener("focus", refreshWhenVisible);
      window.removeEventListener("online", refreshWhenVisible);
      window.clearTimeout(timeoutId);
      controller?.abort();
    };
  }, []);

  return { data, error, isLoading: !data };
}

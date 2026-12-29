import axios, { isCancel } from "axios";
import { useEffect, useState } from "react";

export default function useFetch(url, mountingCall = true, shouldPreservePreviousData = true) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const controller = new AbortController();

  const fetchData = async (newUrl = url) => {
    try {
      setLoading(true);
      if (!shouldPreservePreviousData) {
        setData(null)
      }
      setError(false);
      const result = await axios.get(newUrl, { signal: controller.signal });
      if (!result.data) {
        throw new Error("Something went wrong");
      } else {
        setData(result.data);
      }
    } catch (err) {
      if (isCancel(err)) return; // aborted on unmount, not a real failure
      setError(true);
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (mountingCall) {
      fetchData()
    }
    return () => controller.abort();
  }, []);

  return { data, loading, error, refetch: fetchData };
}

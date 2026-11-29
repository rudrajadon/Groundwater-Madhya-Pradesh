import { useEffect } from "react";
import { useRouter } from "next/router";

// About now opens as a panel inside the map app; keep this route so old links still work.
export default function About() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/?about=1");
  }, [router]);
  return null;
}

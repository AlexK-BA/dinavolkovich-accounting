import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/** Opens a page from the top after a link click; back/forward keeps the browser's position. */
export default function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const type = useNavigationType();
  useEffect(() => {
    if (type !== "POP" && !hash) window.scrollTo(0, 0);
  }, [pathname, hash, type]);
  return null;
}

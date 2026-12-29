import { useState, useRef, useEffect } from "react";
export const useHover = () => {
  const [isHovered, setIsHovered] = useState(false);
  const elementRef = useRef(null);

  useEffect(() => {
    const setHoverOn = () => {
      setIsHovered(true);
    };
    const setHoverOff = () => {
      setIsHovered(false);
    };
    const node = elementRef.current;
    if (!node) return;
    node.addEventListener("mouseenter", setHoverOn);
    node.addEventListener("mouseleave", setHoverOff);

    return () => {
      node.removeEventListener("mouseenter", setHoverOn);
      node.removeEventListener("mouseleave", setHoverOff);
    };
  }, []);

  return [elementRef, isHovered];
};

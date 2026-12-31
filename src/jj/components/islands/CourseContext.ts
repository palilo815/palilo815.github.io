import { createContext, useContext } from "react";
import type { Tone } from "../../lib/types";

type CourseCtx = { courseId: string; color: Tone };

export const CourseContext = createContext<CourseCtx>({
  courseId: "",
  color: "blue",
});
export const useCourse = () => useContext(CourseContext);

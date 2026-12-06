// The member modules for server components: the catalogue and helpers, plus the member's progress.
// This file pulls in server-only code (getProgress); client components import './types' instead.
export {
  MODULES,
  getModule,
  getLesson,
  getLessonByKey,
  nextLesson,
  prevLesson,
  lessonCount,
  moduleProgress,
  overallProgress,
  resumeLesson,
} from './catalog'
export { getProgress, markLesson } from '@/server/member-progress'
export type * from './types'
export { assetPlainText, runsText } from './types'

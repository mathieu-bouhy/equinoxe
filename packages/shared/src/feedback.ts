export const feedbackPageIds=['home','account','company-reporting','budget','dossier','time-tracking','admin-users','admin-integrations','admin-company-config','admin-feedbacks'] as const;
export type FeedbackPageId=(typeof feedbackPageIds)[number];
export type FeedbackStatus='new'|'inProgress'|'resolved';

export interface FeedbackContext {
  pageId:FeedbackPageId;
  pageLabel:string;
  pagePath:string;
  sectionId:string|null;
  viewport:{width:number;height:number};
  capturedAt:string;
}

export interface FeedbackFileMeta {
  id:string;
  name:string;
  mimeType:string;
  size:number;
  kind:'screenshot'|'attachment';
  sha256:string;
}

export interface FeedbackStatusEvent {
  id:string;
  status:FeedbackStatus;
  changedAt:string;
  changedByUserId:string;
  changedByName:string;
}

export interface FeedbackRecord {
  id:string;
  requestKey:string;
  contentHash:string;
  authorId:string;
  authorName:string;
  authorEmail:string;
  message:string;
  context:FeedbackContext;
  status:FeedbackStatus;
  revision:number;
  files:FeedbackFileMeta[];
  history:FeedbackStatusEvent[];
  createdAt:string;
  updatedAt:string;
}

export interface FeedbackListResponse {
  items:FeedbackRecord[];
  total:number;
  newCount:number;
  storage:{usedBytes:number;capacityBytes:number};
}

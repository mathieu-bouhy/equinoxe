import type { FeedbackContext, FeedbackPageId } from '@equinoxe/shared';

const labels:Record<FeedbackPageId,string>={home:'Accueil',account:'Mon compte','company-reporting':'Reporting financier',budget:'Budget',dossier:'Dossier analysé','time-tracking':'Suivi des heures','admin-users':'Administration des utilisateurs','admin-integrations':'Administration des intégrations','admin-company-config':'Configuration société','admin-feedbacks':'Feedbacks'};

export function feedbackContext(pathname:string):FeedbackContext{
  let pageId:FeedbackPageId='home';
  if(pathname==='/compte')pageId='account';
  else if(pathname==='/suivi-des-heures')pageId='time-tracking';
  else if(pathname.startsWith('/societes/'))pageId='company-reporting';
  else if(pathname.startsWith('/budget/'))pageId='budget';
  else if(pathname.startsWith('/dossiers-analyses/'))pageId='dossier';
  else if(pathname==='/administration/utilisateurs')pageId='admin-users';
  else if(pathname==='/administration/integrations')pageId='admin-integrations';
  else if(pathname==='/administration/feedbacks')pageId='admin-feedbacks';
  else if(pathname.startsWith('/administration/configuration/'))pageId='admin-company-config';
  const parts=pathname.split('/').filter(Boolean),sectionId=(parts[parts.length-1]??'').slice(0,120)||null;
  return {pageId,pageLabel:labels[pageId],pagePath:pathname,sectionId,viewport:{width:window.innerWidth,height:window.innerHeight},capturedAt:new Date().toISOString()};
}

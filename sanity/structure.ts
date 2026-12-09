import type {StructureResolver} from 'sanity/structure'

/**
 * Studio sidebar. Editors see the things they change most often first.
 * "Home Page" is a single fixed document (id: homePage).
 */
export const structure: StructureResolver = (S) =>
  S.list()
    .title('Website')
    .items([
      S.listItem()
        .title('Home Page')
        .id('homePage')
        .child(S.document().schemaType('homePage').documentId('homePage').title('Home Page')),
      S.listItem()
        .title('Site Settings (menu, contact)')
        .id('siteSettings')
        .child(S.documentTypeList('siteSettings').title('Site Settings')),
      S.divider(),
      S.documentTypeListItem('page').title('Pages'),
      S.documentTypeListItem('project').title('Works'),
      S.documentTypeListItem('journalEntry').title('Journal'),
      S.documentTypeListItem('albumItem').title('My Album'),
      S.divider(),
      S.documentTypeListItem('activityLog').title('Activity Log'),
    ])

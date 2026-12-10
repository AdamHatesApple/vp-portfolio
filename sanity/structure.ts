import {ClockIcon, CogIcon, ComposeIcon, DocumentsIcon, HomeIcon, ImagesIcon, PlayIcon} from '@sanity/icons'
import type {StructureResolver} from 'sanity/structure'

/**
 * Studio sidebar. Editors see the things they change most often first.
 * "Home Page" is a single fixed document (id: homePage).
 */
export const structure: StructureResolver = (S) =>
  S.list()
    .title('BTTB Movement')
    .items([
      S.listItem()
        .title('Home · 첫 화면')
        .icon(HomeIcon)
        .id('homePage')
        .child(S.document().schemaType('homePage').documentId('homePage').title('Home · 첫 화면')),
      S.documentTypeListItem('project').title('Works · 작품').icon(PlayIcon),
      S.documentTypeListItem('journalEntry').title('Journal · 글').icon(ComposeIcon),
      S.documentTypeListItem('albumItem').title('My Album · 사진').icon(ImagesIcon),
      S.documentTypeListItem('page').title('Pages · 그 밖의 페이지').icon(DocumentsIcon),
      S.divider(),
      S.listItem()
        .title('Site Settings · 메뉴, 연락처, 바닥글')
        .icon(CogIcon)
        .id('siteSettings')
        .child(S.documentTypeList('siteSettings').title('Site Settings')),
      S.documentTypeListItem('activityLog').title('Activity Log · 기록').icon(ClockIcon),
    ])

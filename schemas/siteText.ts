import {TextIcon} from '@sanity/icons'
import {defineField, defineType} from 'sanity'
import {SITE_TEXT_GROUPS, SITE_TEXT_ROWS} from '../sanity/siteTextFields'

/** "Site wording": the short fixed words of the site (menu, headings, labels, hints). */
export default defineType({
  name: 'siteText',
  title: 'Site wording',
  type: 'document',
  icon: TextIcon,
  groups: SITE_TEXT_GROUPS.map((g, i) => ({name: g.name, title: g.title, default: i === 0})),
  fields: SITE_TEXT_ROWS.map(([group, name, value, where]) =>
    defineField({
      name,
      title: value.length > 48 ? `${value.slice(0, 48)}…` : value,
      description: `${where}. 비워 두면 처음 문구가 나옵니다: “${value}”`,
      type: value.length > 60 ? 'text' : 'string',
      ...(value.length > 60 ? {rows: 2} : {}),
      group,
      initialValue: value,
    }),
  ),
  preview: {prepare: () => ({title: 'Site wording · 사이트 문구'})},
})

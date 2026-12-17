import type { Schema, Struct } from '@strapi/strapi';

export interface ElementsAction extends Struct.ComponentSchema {
  collectionName: 'components_elements_actions';
  info: {
    displayName: '\u884C\u52A8\u6309\u94AE';
  };
  attributes: {
    label: Schema.Attribute.String & Schema.Attribute.Required;
    type: Schema.Attribute.Enumeration<['primary', 'secondary', 'outline']> &
      Schema.Attribute.DefaultTo<'primary'>;
    url: Schema.Attribute.String;
  };
}

export interface ElementsCard extends Struct.ComponentSchema {
  collectionName: 'components_elements_cards';
  info: {
    description: '\u533A\u5757\u5185\u6700\u5C0F\u5185\u5BB9\u5355\u5143\uFF1Alabel \u901A\u7528\u77ED\u6807\uFF08\u533A\u57DF\u540D/\u56FE\u6807\u5B57\uFF0C\u5E8F\u53F7\u4E0D\u5165\u5E93\uFF09\uFF0Cfootnote \u627F\u8F7D\u4EA4\u4ED8/\u7ED3\u8BBA\u884C';
    displayName: '\u5361\u7247';
  };
  attributes: {
    body: Schema.Attribute.Text;
    ctaText: Schema.Attribute.String;
    footnote: Schema.Attribute.String;
    heading: Schema.Attribute.String & Schema.Attribute.Required;
    icon: Schema.Attribute.Media<'images'>;
    label: Schema.Attribute.String;
    link: Schema.Attribute.String;
    list: Schema.Attribute.Component<'elements.list', false>;
    tag: Schema.Attribute.String;
  };
}

export interface ElementsList extends Struct.ComponentSchema {
  collectionName: 'components_elements_lists';
  info: {
    displayName: '\u8981\u70B9\u5217\u8868';
  };
  attributes: {
    items: Schema.Attribute.Component<'shared.term-item', true>;
    style: Schema.Attribute.Enumeration<
      ['plain', 'diamond', 'numbered', 'check', 'cards']
    > &
      Schema.Attribute.DefaultTo<'plain'>;
  };
}

export interface ElementsLogoGroup extends Struct.ComponentSchema {
  collectionName: 'components_elements_logo_groups';
  info: {
    description: '\u751F\u6001\u4F19\u4F34\u4E00\u7EC4\uFF1A\u4E0A\u65B9\u5C0F\u5B57 + \u4E3B\u6807\u9898 + \u7EC4\u5185 Logo \u5217\u8868\uFF083.3 \u8BBE\u8BA1\u7A3F\u56DB\u8272\u5361\u53E3\u5F84\uFF09';
    displayName: 'Logo \u5206\u7EC4';
  };
  attributes: {
    label: Schema.Attribute.String;
    logos: Schema.Attribute.Component<'elements.logo-item', true>;
    summary: Schema.Attribute.Text &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 100;
      }>;
    title: Schema.Attribute.String;
  };
}

export interface ElementsLogoItem extends Struct.ComponentSchema {
  collectionName: 'components_elements_logo_items';
  info: {
    description: '\u751F\u6001\u4F19\u4F34\u5355\u9879\uFF1Aimage \u7A7A\u65F6\u524D\u53F0\u6E32\u67D3\u516C\u53F8\u540D\u6587\u5B57\u5361\uFF08\u6B63\u5F0F Logo \u5230\u4F4D\u540E\u540E\u53F0\u4E0A\u4F20\u66FF\u6362\uFF0C\u96F6\u4EE3\u7801\uFF09';
    displayName: 'Logo \u9879';
  };
  attributes: {
    image: Schema.Attribute.Media<'images'>;
    name: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface ElementsMediaPanel extends Struct.ComponentSchema {
  collectionName: 'components_elements_media_panels';
  info: {
    displayName: '\u5A92\u4F53\u9762\u677F';
  };
  attributes: {
    caption: Schema.Attribute.Text;
    checks: Schema.Attribute.Component<'elements.list', false>;
    ctaText: Schema.Attribute.String;
    eyebrow: Schema.Attribute.String;
    image: Schema.Attribute.Media<'images'>;
    interval: Schema.Attribute.Enumeration<
      ['2000', '3000', '4000', '5000', '6000', '8000']
    > &
      Schema.Attribute.DefaultTo<'3000'>;
    kind: Schema.Attribute.Enumeration<
      [
        'image',
        'imageCard',
        'carousel',
        'showcase',
        'govCard',
        'eventCard',
        'screen',
        'cover',
        'panel',
        'compliance',
      ]
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'image'>;
    kvRows: Schema.Attribute.Component<'shared.kv-row', true>;
    link: Schema.Attribute.String;
    linkPrimary: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    miniItems: Schema.Attribute.Component<'shared.meta-row', true>;
    slides: Schema.Attribute.Component<'elements.slide', true> &
      Schema.Attribute.SetMinMax<
        {
          max: 5;
        },
        number
      >;
    title: Schema.Attribute.String;
  };
}

export interface ElementsSectionHead extends Struct.ComponentSchema {
  collectionName: 'components_elements_section_heads';
  info: {
    displayName: '\u533A\u5757\u6807\u9898';
  };
  attributes: {
    align: Schema.Attribute.Enumeration<['center', 'left']> &
      Schema.Attribute.DefaultTo<'center'>;
    eyebrow: Schema.Attribute.String;
    heading: Schema.Attribute.String & Schema.Attribute.Required;
    lead: Schema.Attribute.Text;
  };
}

export interface ElementsSlide extends Struct.ComponentSchema {
  collectionName: 'components_elements_slides';
  info: {
    description: 'carousel \u9762\u677F\u5355\u5F20\u8F6E\u64AD\u56FE\uFF082.0 PRD 1.2/5.1\uFF09\uFF1Aimage \u5EFA\u8BAE\u4F20\u56FE\uFF0C\u672A\u4F20\u56FE\u6761\u76EE\u524D\u53F0\u81EA\u52A8\u8FC7\u6EE4\u3001\u4E0D\u62E6\u540E\u53F0\u4FDD\u5B58\uFF0Ccaption \u4E3A\u56FE\u5185/\u56FE\u4E0B\u8BF4\u660E';
    displayName: '\u8F6E\u64AD\u56FE';
  };
  attributes: {
    caption: Schema.Attribute.String;
    image: Schema.Attribute.Media<'images'>;
  };
}

export interface ElementsSolutionItem extends Struct.ComponentSchema {
  collectionName: 'components_elements_solution_items';
  info: {
    description: '\u6298\u53E0\u5361\u5355\u6761\uFF1Alogo \u7A7A\u65F6\u524D\u53F0\u6E32\u67D3\u65B9\u6848\u540D\u6587\u5B57\uFF1Bcover \u6536\u8D77\u6001\u53F3\u4FA7\u7F29\u7565\uFF1Bbody \u5C55\u5F00\u6001\u56FE\u6587';
    displayName: '\u89E3\u51B3\u65B9\u6848\u9879';
  };
  attributes: {
    body: Schema.Attribute.RichText;
    cover: Schema.Attribute.Media<'images'>;
    logo: Schema.Attribute.Media<'images'>;
    summary: Schema.Attribute.Text &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 150;
      }>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SectionsCardGrid extends Struct.ComponentSchema {
  collectionName: 'components_sections_card_grids';
  info: {
    description: '\u5361\u7247\u9635\u5217\u533A\u5757\uFF1A\u4E09\u5217 feature \u5361 / \u56DB\u5217\u80FD\u529B\u5361\u7B49\uFF0C\u5361\u7247\u5E8F\u53F7\u7531\u524D\u7AEF\u6309\u5E03\u5C40\u6E32\u67D3\uFF08\u4E0D\u5165\u5E93\uFF09';
    displayName: '\u5361\u7247\u7F51\u683C';
  };
  attributes: {
    anchor: Schema.Attribute.String;
    cards: Schema.Attribute.Component<'elements.card', true>;
    columns: Schema.Attribute.Enumeration<['auto', '3', '4']> &
      Schema.Attribute.DefaultTo<'auto'>;
    footerAction: Schema.Attribute.Component<'elements.action', false>;
    head: Schema.Attribute.Component<'elements.section-head', false>;
    layout: Schema.Attribute.Enumeration<
      [
        'grid',
        'detail',
        'layer',
        'deliverable',
        'numbered',
        'row',
        'research',
        'benefit',
        'catalog',
        'partner',
      ]
    > &
      Schema.Attribute.DefaultTo<'grid'>;
    theme: Schema.Attribute.Enumeration<['default', 'tint', 'navy']> &
      Schema.Attribute.DefaultTo<'default'>;
  };
}

export interface SectionsContentGrid extends Struct.ComponentSchema {
  collectionName: 'components_sections_content_grids';
  info: {
    description: '\u6D1E\u5BDF/\u51FA\u7248\u7269/\u65B0\u95FB\u5185\u5BB9\u5361\u9635\u5217\uFF1Bkind=news \u65F6\u81EA\u52A8\u62C9\u6700\u65B0 newsLimit \u6761\uFF08\u4E0D\u914D cards\uFF09';
    displayName: '\u5185\u5BB9\u5361\u7F51\u683C';
  };
  attributes: {
    cards: Schema.Attribute.Component<'elements.card', true>;
    featured: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    head: Schema.Attribute.Component<'elements.section-head', false>;
    kind: Schema.Attribute.Enumeration<
      ['insight', 'publication', 'news', 'insightList']
    > &
      Schema.Attribute.DefaultTo<'insight'>;
    linkCards: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    moreLabel: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true;
        };
      }>;
    moreUrl: Schema.Attribute.String;
    newsLimit: Schema.Attribute.Integer;
  };
}

export interface SectionsCtaBand extends Struct.ComponentSchema {
  collectionName: 'components_sections_cta_bands';
  info: {
    description: '\u9875\u5C3E\u8F6C\u5316\u6761\uFF08id=contact \u951A\u70B9\uFF09\uFF1A\u6309\u94AE\u94FE\u63A5\u9ED8\u8BA4\u53D6\u5168\u5C40\u8868\u5355 formUrl\uFF0C\u6309\u94AE\u81EA\u8EAB url \u7559\u7A7A\uFF1BformUrlOverride \u53EF\u8986\u5199';
    displayName: '\u884C\u52A8\u53F7\u53EC\u6761';
  };
  attributes: {
    anchor: Schema.Attribute.String;
    buttons: Schema.Attribute.Component<'elements.action', true> &
      Schema.Attribute.SetMinMax<
        {
          max: 2;
          min: 1;
        },
        number
      >;
    eyebrow: Schema.Attribute.String;
    formUrlOverride: Schema.Attribute.String;
    head: Schema.Attribute.Component<'elements.section-head', false>;
    heading: Schema.Attribute.String;
    text: Schema.Attribute.Text;
    tip: Schema.Attribute.String;
  };
}

export interface SectionsHero extends Struct.ComponentSchema {
  collectionName: 'components_sections_heroes';
  info: {
    description: '\u9875\u9762\u9996\u5C4F\uFF1A\u6587\u6848 + \u884C\u52A8\u6309\u94AE + \u4FE1\u4EFB\u5FBD\u6807 + \u53F3\u4FA7\u5A92\u4F53\u9762\u677F\uFF1Btheme=cover \u4E3A\u767D\u76AE\u4E66\u5C01\u9762\u53D8\u4F53\uFF08\u53F3\u680F\u914D media-panel kind=cover \u7684 CSS \u4E66\u5C01\uFF09';
    displayName: '\u4E3B\u89C6\u89C9 Hero';
  };
  attributes: {
    actions: Schema.Attribute.Component<'elements.action', true> &
      Schema.Attribute.SetMinMax<
        {
          max: 2;
        },
        number
      >;
    badges: Schema.Attribute.Component<'shared.badge', true>;
    detail: Schema.Attribute.Text;
    eyebrow: Schema.Attribute.String;
    heading: Schema.Attribute.RichText;
    lead: Schema.Attribute.Text;
    metaRows: Schema.Attribute.Component<'shared.meta-row', true>;
    rightPanel: Schema.Attribute.Component<'elements.media-panel', false>;
    theme: Schema.Attribute.Enumeration<['home', 'content', 'cover']> &
      Schema.Attribute.DefaultTo<'home'>;
  };
}

export interface SectionsLogoWall extends Struct.ComponentSchema {
  collectionName: 'components_sections_logo_walls';
  info: {
    description: '\u751F\u6001\u4F19\u4F34 Logo \u5206\u7EC4\u5361\uFF083.3 \u8BBE\u8BA1\u7A3F\uFF09\uFF1A\u533A\u5757\u6807\u9898 + \u56DB\u8272\u5206\u7EC4\u5361\u6A2A\u6392';
    displayName: 'Logo \u5899';
  };
  attributes: {
    groups: Schema.Attribute.Component<'elements.logo-group', true>;
    head: Schema.Attribute.Component<'elements.section-head', false>;
  };
}

export interface SectionsProcessFlow extends Struct.ComponentSchema {
  collectionName: 'components_sections_process_flows';
  info: {
    description: '\u6B65\u9AA4\u5E8F\u5217\uFF08\u7814\u7A76\u8BCA\u65AD\u2192\u6301\u7EED\u8FD0\u8425\u7B49\uFF09\uFF1A\u6B65\u9AA4\u5E8F\u53F7\u7531\u524D\u7AEF\u6309\u53D8\u4F53\u6E32\u67D3\uFF08\u6A2A\u5411\u963F\u62C9\u4F2F / \u7EB5\u5411\u4E2D\u6587\u6570\u5B57\uFF09\uFF0C\u4E0D\u5165\u5E93\uFF1Bfootnote \u627F\u8F7D\u300C\u4EA4\u4ED8\u300D\u811A\u6CE8';
    displayName: '\u6D41\u7A0B\u6B65\u9AA4';
  };
  attributes: {
    head: Schema.Attribute.Component<'elements.section-head', false>;
    orientation: Schema.Attribute.Enumeration<['horizontal', 'vertical']> &
      Schema.Attribute.DefaultTo<'horizontal'>;
    steps: Schema.Attribute.Component<'elements.card', true>;
    theme: Schema.Attribute.Enumeration<['default', 'tint']> &
      Schema.Attribute.DefaultTo<'default'>;
  };
}

export interface SectionsSignalBand extends Struct.ComponentSchema {
  collectionName: 'components_sections_signal_bands';
  info: {
    description: '\u6DF1\u8272\u7D27\u6392\u6761\u5E26\uFF08\u6218\u7565/\u5E73\u53F0/\u8D44\u6E90\u7C7B\u56DB\u683C\u6807\u8BED\uFF09\uFF0C\u672C\u533A\u5757\u4E0D\u663E\u793A\u6807\u9898\uFF0Chead \u4E0D\u6E32\u67D3';
    displayName: '\u4FE1\u53F7\u6761\u5E26';
  };
  attributes: {
    items: Schema.Attribute.Component<'shared.meta-row', true>;
  };
}

export interface SectionsSolutionList extends Struct.ComponentSchema {
  collectionName: 'components_sections_solution_lists';
  info: {
    description: '\u5171\u540C\u4F53\u6838\u5FC3\u89E3\u51B3\u65B9\u6848\uFF082.0 PRD 7.2\uFF09\uFF1A\u539F\u751F details/summary \u6298\u53E0\u5361\uFF0C\u9ED8\u8BA4\u6536\u8D77\u70B9\u51FB\u5C55\u5F00';
    displayName: '\u89E3\u51B3\u65B9\u6848\u6298\u53E0\u5217\u8868';
  };
  attributes: {
    head: Schema.Attribute.Component<'elements.section-head', false>;
    solutions: Schema.Attribute.Component<'elements.solution-item', true>;
  };
}

export interface SectionsSplitMedia extends Struct.ComponentSchema {
  collectionName: 'components_sections_split_medias';
  info: {
    description: '\u5DE6\u6587\u53F3\u5361\u5206\u680F\u533A\u5757\uFF1A\u53F3\u4FA7\u4E3A\u5A92\u4F53\u9762\u677F\uFF08govCard/showcase/screen \u7B49 kind \u53D8\u4F53\uFF09';
    displayName: '\u56FE\u6587\u5206\u680F';
  };
  attributes: {
    actions: Schema.Attribute.Component<'elements.action', true> &
      Schema.Attribute.SetMinMax<
        {
          max: 2;
        },
        number
      >;
    checks: Schema.Attribute.Component<'elements.list', false>;
    head: Schema.Attribute.Component<'elements.section-head', false>;
    lead: Schema.Attribute.Text;
    rightPanel: Schema.Attribute.Component<'elements.media-panel', false>;
    theme: Schema.Attribute.Enumeration<['default', 'tint', 'dark']> &
      Schema.Attribute.DefaultTo<'default'>;
  };
}

export interface SectionsStatStrip extends Struct.ComponentSchema {
  collectionName: 'components_sections_stat_strips';
  info: {
    description: '\u5927\u6570\u5B57\u6307\u6807\u6761\uFF08value \u542B\u5355\u4F4D/\u52A0\u53F7\uFF0C\u5982\u300C30+\u300D\u300C100E\u300D\uFF09\uFF1B\u5E8F\u53F7\u4E0E\u683C\u5F0F\u7531\u524D\u7AEF\u6309\u76AE\u80A4\u6E32\u67D3';
    displayName: '\u6570\u5B57\u6307\u6807\u6761';
  };
  attributes: {
    head: Schema.Attribute.Component<'elements.section-head', false>;
    stats: Schema.Attribute.Component<'shared.stat-item', true>;
  };
}

export interface SharedBadge extends Struct.ComponentSchema {
  collectionName: 'components_shared_badges';
  info: {
    displayName: '\u4FE1\u4EFB\u5FBD\u6807';
  };
  attributes: {
    text: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedContactEmail extends Struct.ComponentSchema {
  collectionName: 'components_shared_contact_emails';
  info: {
    description: '\u4E3B\u7AD9\u9875\u811A\u8054\u7CFB\u6211\u4EEC\u90AE\u7BB1\u6761\u76EE\uFF08site-config-main\uFF09\uFF0C\u6E32\u67D3\u4E3A mailto \u94FE\u63A5';
    displayName: '\u8054\u7CFB\u90AE\u7BB1';
  };
  attributes: {
    email: Schema.Attribute.Email & Schema.Attribute.Required;
  };
}

export interface SharedFooterLink extends Struct.ComponentSchema {
  collectionName: 'components_shared_footer_links';
  info: {
    description: '\u5168\u5C40\u4EF6\u914D\u7F6E\u7528\u94FE\u63A5\u9879\uFF08site-config \u9875\u811A\u94FE\u63A5\u7EC4\uFF09\uFF0C\u975E\u5185\u5BB9\u533A\u5757\u5143\u7D20\u3002url \u53EF\u7A7A\uFF1A\u7A7A\u503C\u6E32\u67D3\u4E3A\u7EAF\u6587\u672C\u5360\u4F4D\u9879\uFF0808 \u53F7\uFF1Av0.3 \u5FEB\u901F\u5165\u53E3\u7684\u300C\u5BA2\u6237\u5165\u53E3\uFF08\u5373\u5C06\u5F00\u653E\uFF09\u300D\uFF09';
    displayName: '\u9875\u811A\u94FE\u63A5';
  };
  attributes: {
    label: Schema.Attribute.String & Schema.Attribute.Required;
    url: Schema.Attribute.String;
  };
}

export interface SharedKvRow extends Struct.ComponentSchema {
  collectionName: 'components_shared_kv_rows';
  info: {
    displayName: '\u952E\u503C\u884C';
  };
  attributes: {
    key: Schema.Attribute.String & Schema.Attribute.Required;
    value: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedMetaRow extends Struct.ComponentSchema {
  collectionName: 'components_shared_meta_rows';
  info: {
    displayName: '\u5143\u4FE1\u606F\u884C';
  };
  attributes: {
    label: Schema.Attribute.String & Schema.Attribute.Required;
    text: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedSeo extends Struct.ComponentSchema {
  collectionName: 'components_shared_seos';
  info: {
    displayName: 'SEO';
  };
  attributes: {
    description: Schema.Attribute.Text;
    noindex: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    ogImage: Schema.Attribute.Media<'images'>;
    title: Schema.Attribute.String;
  };
}

export interface SharedStatItem extends Struct.ComponentSchema {
  collectionName: 'components_shared_stat_items';
  info: {
    displayName: '\u6570\u5B57\u6307\u6807';
  };
  attributes: {
    label: Schema.Attribute.String & Schema.Attribute.Required;
    value: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedTermItem extends Struct.ComponentSchema {
  collectionName: 'components_shared_term_items';
  info: {
    displayName: '\u8BCD\u6761\u9879';
  };
  attributes: {
    icon: Schema.Attribute.Media<'images'>;
    term: Schema.Attribute.String;
    text: Schema.Attribute.Text;
  };
}

declare module '@strapi/strapi' {
  export module Public {
    export interface ComponentSchemas {
      'elements.action': ElementsAction;
      'elements.card': ElementsCard;
      'elements.list': ElementsList;
      'elements.logo-group': ElementsLogoGroup;
      'elements.logo-item': ElementsLogoItem;
      'elements.media-panel': ElementsMediaPanel;
      'elements.section-head': ElementsSectionHead;
      'elements.slide': ElementsSlide;
      'elements.solution-item': ElementsSolutionItem;
      'sections.card-grid': SectionsCardGrid;
      'sections.content-grid': SectionsContentGrid;
      'sections.cta-band': SectionsCtaBand;
      'sections.hero': SectionsHero;
      'sections.logo-wall': SectionsLogoWall;
      'sections.process-flow': SectionsProcessFlow;
      'sections.signal-band': SectionsSignalBand;
      'sections.solution-list': SectionsSolutionList;
      'sections.split-media': SectionsSplitMedia;
      'sections.stat-strip': SectionsStatStrip;
      'shared.badge': SharedBadge;
      'shared.contact-email': SharedContactEmail;
      'shared.footer-link': SharedFooterLink;
      'shared.kv-row': SharedKvRow;
      'shared.meta-row': SharedMetaRow;
      'shared.seo': SharedSeo;
      'shared.stat-item': SharedStatItem;
      'shared.term-item': SharedTermItem;
    }
  }
}

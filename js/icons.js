const paths = {
  dumbbell: '<g transform="rotate(-35 12 12)"><path d="M3 9v6m18-6v6M8 12h8"/><rect x="4" y="5.5" width="4" height="13" rx="1.5"/><rect x="16" y="5.5" width="4" height="13" rx="1.5"/></g>',
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  records: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 16v-3m4 3V9m4 7v-5"/>',
  settings:'<path d="m9 4 .7-1.5h4.6L15 4l1.2.7 1.8-.2 2.3 4-1 1.5v2l1 1.5-2.3 4-1.8-.2L15 18l-.7 2h-4.6L9 18l-1.3-.7-1.8.2-2.3-4 1.1-1.5v-2l-1.1-1.5 2.3-4 1.8.2z" transform="translate(0 1)"/><circle cx="12" cy="12" r="3"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-14 4h2m3 0h2"/>',
  scale:'<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M7 9a7 7 0 0 1 10 0l-3 4h-4zM12 10l1.4-2.2"/>',
  zap:'<path d="m13.5 2-10 12h7l-1 8 11-13h-7z"/>', leaf:'<path d="M20.5 3.5C12 2 4 5.5 4 12a6.5 6.5 0 0 0 7 6.5c6.7-.4 8.7-6.9 9.5-15zM3 21l12-12"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>', timer:'<circle cx="12" cy="14" r="8"/><path d="M9 2h6m-3 1v3m5.5 1 2-2M12 14l3-4"/>',
  'arrow-right':'<path d="M4 12h15m-6-6 6 6-6 6"/>', 'arrow-left':'<path d="M20 12H5m6 6-6-6 6-6"/>', 'arrow-up-right':'<path d="M6 18 18 6M7 6h11v11"/>',
  'chevron-right':'<path d="m9 5 7 7-7 7"/>','chevron-left':'<path d="m15 5-7 7 7 7"/>','chevron-down':'<path d="m5 9 7 7 7-7"/>',
  check:'<path d="m4.5 12 5 5 10-11"/>', plus:'<path d="M12 5v14m-7-7h14"/>', minus:'<path d="M5 12h14"/>', x:'<path d="m6 6 12 12m0-12L6 18"/>',
  shield:'<path d="m12 2 8 3v6c0 5-4 8.5-8 11-4-2.5-8-6-8-11V5z"/><path d="m8.5 11.5 2.5 2.5 4.5-5"/>',
  activity:'<path d="M2 12h4l3-8 5 16 3-8h5"/>', repeat:'<path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h14M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H4"/>',
  trend:'<path d="m3 16 6-7 4 4 8-8m-6 0h6v6"/>', edit:'<path d="m14 5 5 5M3 21l5-1 13-13-4-4L4 16z"/>',trash:'<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7"/>',
  cloud:'<path d="M6 18a5 5 0 0 1-1-10A7 7 0 0 1 18 7a5.5 5.5 0 0 1 0 11z"/>', download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>', upload:'<path d="M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5"/>',file:'<path d="M5 3h9l5 5v13H5zM14 3v5h5M8 13h8m-8 4h6"/>',save:'<path d="M3 3h14l4 4v14H3zM7 3v6h9V3m-9 18v-8h10v8"/>',
  shoe:'<path d="m3 13 3-7 3 3 4 2 3 3 4 1c1.5.4 2 2 1 4H3c-1 0-1-3 0-6zM3 16.5h14M12 11l-1.5 1.5m4-0.5L13 14"/>',
  phone:'<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 5h4m-3 14h2"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.25"/>',
  bars:'<path d="M5 20v-6h3v6zm6 0V9h3v11zm6 0V4h3v16z"/>', layers:'<path d="m12 3 10 6-10 6L2 9zM3 13l9 5 9-5M3 17l9 5 9-5"/>'
};
export function icon(name,size=20){return `<svg aria-hidden="true" focusable="false" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${paths[name] || paths.info}</svg>`;}

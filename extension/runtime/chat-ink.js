/* YouTube live chat runs in a separate document. Apply its text overrides there. */
(() => {
  const sheet=document.createElement('style'),fontState={};
  ThemeState.subscribe((state,keys)=>{
    if(!keys.includes('theme'))return;
    const theme=ThemeStudio.forRuntime(ThemeSchema.forDisplay(state.theme));
    ThemeStudio.loadAllFonts(theme,document,fontState);
    sheet.textContent=theme.enabled?ThemeScopeTypography.layers+ThemeSelectors.textCSS(theme.textColors)+ThemeTextPaint.css(theme)+ThemeStudio.directElementCSS(theme):'';
    if(!sheet.isConnected)(document.head||document.documentElement).append(sheet);
  });
})();

export const WALLPAPERS = [
  {
    id: 'default',
    name: 'Pulse Classic',
    description: 'Subtle radial pulse with theme-aware backdrop',
    previewClass: 'bg-[radial-gradient(ellipse_at_top,_#6366f130,_#0f172a_70%)]',
    containerClass: 'bg-panel bg-[radial-gradient(var(--chat-wallpaper-dots)_1px,transparent_1px)] [background-size:20px_20px]',
  },
  {
    id: 'midnight',
    name: 'Midnight Eclipse',
    description: 'Deep obsidian and deep navy aura',
    previewClass: 'bg-gradient-to-br from-[#0b0f19] via-[#111827] to-[#030712]',
    containerClass: 'bg-gradient-to-br from-[#0b0f19] via-[#111827] to-[#030712]',
  },
  {
    id: 'emerald_forest',
    name: 'Emerald Forest',
    description: 'Atmospheric dark forest emerald gradient',
    previewClass: 'bg-[radial-gradient(ellipse_at_top_right,_#10b98135,_#041e15_75%)]',
    containerClass: 'bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-emerald-950/40 via-surface to-[#041a12]',
  },
  {
    id: 'sunset_glow',
    name: 'Sunset Glow',
    description: 'Rich dark indigo to plum gradient glow',
    previewClass: 'bg-gradient-to-b from-[#250d30] via-[#150a21] to-[#0c0514]',
    containerClass: 'bg-gradient-to-b from-[#250d30] via-[#150a21] to-surface',
  },
  {
    id: 'carbon_mesh',
    name: 'Carbon Mesh',
    description: 'Precision dotted tech grid overlay',
    previewClass: 'bg-[#121622] bg-[radial-gradient(#ffffff20_1px,transparent_1px)] [background-size:10px_10px]',
    containerClass: 'bg-surface bg-[radial-gradient(#ffffff15_1px,transparent_1px)] [background-size:16px_16px]',
  },
  {
    id: 'constellation',
    name: 'Constellation',
    description: 'Starry galaxy dual nebula ambient glow',
    previewClass: 'bg-[#0f111a] bg-[radial-gradient(circle_at_30%_30%,_#6366f130_0%,_transparent_60%),radial-gradient(circle_at_70%_70%,_#f43f5e25_0%,_transparent_60%)]',
    containerClass: 'bg-surface bg-[radial-gradient(circle_at_20%_30%,_rgba(99,102,241,0.18)_0%,_transparent_50%),radial-gradient(circle_at_80%_70%,_rgba(244,63,94,0.15)_0%,_transparent_50%)]',
  },
  {
    id: 'doodle',
    name: 'Chat Doodle',
    description: 'Classic WhatsApp-style geometric pattern',
    previewClass: 'bg-[#111420] bg-[radial-gradient(#ffffff18_1px,transparent_1px),radial-gradient(#ffffff10_1px,transparent_1px)] [background-size:14px_14px,7px_7px] [background-position:0_0,7px_7px]',
    containerClass: 'bg-surface bg-[radial-gradient(#ffffff0f_1px,transparent_1px),radial-gradient(#ffffff08_1px,transparent_1px)] [background-size:24px_24px,12px_12px] [background-position:0_0,12px_12px]',
  },
  {
    id: 'ocean_depths',
    name: 'Ocean Depths',
    description: 'Deep abyss cyan and dark marine tones',
    previewClass: 'bg-gradient-to-b from-[#062438] via-[#041624] to-[#020b12]',
    containerClass: 'bg-gradient-to-b from-[#062438] via-[#041624] to-surface',
  },
];

export const getWallpaperContainerClass = (wallpaperId) => {
  const match = WALLPAPERS.find((w) => w.id === wallpaperId);
  return match ? match.containerClass : WALLPAPERS[0].containerClass;
};

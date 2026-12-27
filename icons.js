// Side profiles for the quick slots and equipment selector. All coordinates use a 100 × 54 canvas.
function weaponArt(id) {
  const ink = '#111a25',
    dark = '#546479',
    steel = '#92a5b8',
    silver = '#dce6ec';
  const white = '#fff',
    wood = '#e69b55',
    brown = '#9f5939',
    gold = '#ffcb41';
  const path = (fill, d, width = 2) =>
    `<path d="${d}" fill="${fill}" stroke="${ink}" stroke-width="${width}"/>`;
  const shape = (fill, d) => path(fill, d, 0);
  const line = (d, width = 1.6) => path('none', d, width);
  const dot = (x, y, r, color = ink) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
  let svg;
  switch (id) {
    case 'm4':
      svg =
        path(steel, 'M16 18H38V25H16ZM71 19H94V24H71Z') +
        path(silver, 'M90 18H97V25H90ZM4 16H23V24L12 30L10 35H4Z') +
        shape(steel, 'M5 22H22L11 28L9 33H5Z') +
        line('M8 17V32M12 22H18M94 19V21') +
        line('M36 27V34H45L50 27M41 28L42 31', 2.3) +
        path(dark, 'M33 26L28 42L36 44L40 29ZM47 27Q48 37 53 45L63 41Q57 33 57 26Z') +
        shape(steel, 'M50 30L53 30L58 41L55 42Z') +
        path(silver, 'M30 17L32 10H47L51 17H46L44 14H36L35 17ZM68 20L74 11H76V21Z') +
        path(silver, 'M28 16H56V19H59V28L47 31L43 28H32L31 26H28Z') +
        shape(white, 'M29 17H55V20H29Z') +
        shape(steel, 'M29 23H57V27L47 29L43 26H32L31 25H29Z') +
        path(steel, 'M54 16H75V27H54Z') +
        shape(silver, 'M55 17H74V21H55Z') +
        line('M59 19V23M63 19V23M67 19V23M71 19V23M39 20H49', 2.2) +
        dot(33, 21, 1.5) +
        dot(49, 25, 1.3);
      break;
    case 'vector':
      svg =
        path(steel, 'M5 13H30L42 19V25L27 20H12L10 36H5Z') +
        shape(white, 'M6 14H29L33 17H6Z') +
        path(dark, 'M36 22L29 39L39 41L45 26ZM64 33L67 49L77 48L74 33Z') +
        line('M42 24L44 32H58M48 25L47 28', 2.4) +
        path(steel, 'M51 12V6H62L65 12ZM74 15H89V23H74ZM88 13H95V25H88Z') +
        path(silver, 'M33 12H80V24H75L78 37H60L52 25H36L33 22Z') +
        shape(white, 'M34 13H79V16H34Z') +
        shape(steel, 'M34 20H79V23H73L76 36H62L54 24H37Z') +
        line('M34 12H80M75 9V12M38 9V12M45 17H57M68 16V19M72 16V19M76 16V19', 2.3) +
        path(gold, 'M58 25H70L72 33H64Z', 1.5) +
        dot(39, 18, 1.8) +
        line('M70 41L71 46M34 35L36 30');
      break;
    case 'awm':
      svg =
        path(steel, 'M50 20H96V25H50ZM90 19H97V26H90Z') +
        path(dark, 'M40 28V38H52V28ZM4 18H9V37H4Z') +
        line('M28 28L30 35H37L41 28M34 29V32', 2.1) +
        path('#a6c976', 'M9 20H23L28 23H37V20H66L64 28H36L32 30L29 41H21L24 30L9 35Z') +
        shape('#64854e', 'M10 29L27 26H64L63 27H35L31 29L28 40H23L26 28L10 33Z') +
        path('#d1e494', 'M10 16H23V21H10Z') +
        path(silver, 'M29 18H51V24H29Z') +
        line('M37 19V13M49 19V13M42 10V7', 3.4) +
        path(steel, 'M27 8H34L36 10H50L56 7H61V17H56L50 14H36L34 16H27Z') +
        shape(white, 'M28 9H33V11H28ZM55 9H60V11H55ZM37 11H50V12H37Z') +
        line('M32 9V15M57 8V16M34 21H44M55 24H61M44 32H48') +
        dot(27, 26, 1.6);
      break;
    case 'sks':
      svg =
        path(steel, 'M60 18H96V23H60ZM84 19L89 12H91V19ZM27 16H50V24H27Z') +
        path(dark, 'M46 26Q46 32 51 41L62 37Q55 29 55 24Z') +
        line('M34 28L37 34H43L46 27M39 28L40 31', 2.4) +
        path(wood, 'M4 25L20 24L28 20L35 23H69L64 28H36L29 32L23 31L5 41Z') +
        shape(brown, 'M5 35L26 28L33 26H65L64 27H35L28 31L23 30L6 39Z') +
        path(wood, 'M48 16H66L69 23H48Z') +
        shape('#ffce86', 'M50 17H65L66 19H50ZM7 26H18L7 29Z') +
        line('M8 25L9 38M30 16V13M45 16V12M34 20H40M53 20H61M71 19V25M87 22V26M92 19V22', 2) +
        dot(29, 26, 1.4);
      break;
    case 'pump':
      svg =
        path(steel, 'M42 17H96V22H42ZM48 22H89V28H48Z') +
        shape(white, 'M50 18H95V20H50Z') +
        line('M89 17V14M85 22V27M34 27L37 34H44L46 28M41 29L42 31', 2.2) +
        path(wood, 'M4 23H20L30 19H36V28L29 33L23 31L6 40Z') +
        shape(brown, 'M6 33L28 26H35L29 32L23 30L7 38Z') +
        path(silver, 'M29 17H52V29H34L29 26Z') +
        shape(steel, 'M30 24H51V28H35Z') +
        path(wood, 'M55 22H76L78 24V30L76 32H55L53 30V24Z') +
        shape('#ffce86', 'M56 23H75L77 25H54Z') +
        line('M8 24L10 37M37 21H46M58 26V30M63 26V30M68 26V30M73 26V30', 2);
      break;
    case 'p92':
      svg =
        line('M42 23L44 33H55L59 24M50 24L51 29', 2.8) +
        path(steel, 'M22 18H77L74 25H46L41 30L36 48H17L25 27L22 24H19V21Z', 2.5) +
        path(silver, 'M22 10H79V21H20Z', 2.5) +
        shape(white, 'M23 11H77V15H23Z') +
        path(dark, 'M28 26H40L34 44H21Z') +
        line('M25 10V7M73 10V7M29 13L27 18M34 13L32 18M39 13L37 18M49 14H60M79 15H81', 2.5) +
        dot(32, 31, 1.6, silver) +
        dot(28, 39, 1.6, silver);
      break;
    case 'eagle':
      svg =
        line('M42 24L44 34H56L61 24M50 26L52 30', 2.7) +
        path(steel, 'M20 18H79V26H49L42 32L37 47H15L23 29L22 25H16Z', 2.5) +
        path(silver, 'M16 20L22 9H45L49 11H83V22H17Z', 2.5) +
        shape(white, 'M23 10H44L47 13H81V16H21Z') +
        path(dark, 'M27 27H40L34 44H19Z') +
        line(
          'M23 8V6M77 10V7M29 13L26 18M35 13L32 18M41 13L38 18M49 11L47 21M66 22V26M72 22V26M75 15H79',
          2.3,
        ) +
        line('M16 48H38', 3.2) +
        dot(30, 35, 2.1, gold);
      break;
    case 'revolver':
      svg =
        path(steel, 'M46 10H86V20H82V24H46Z', 2.4) +
        shape(silver, 'M49 11H85V17H49Z') +
        line('M41 25Q41 39 55 34L58 24M49 26L50 30M76 11L81 6H83V10M65 15H80', 2.6) +
        path(silver, 'M21 9L27 11H57L62 19L57 27H46L40 31L35 45H15L23 28V18L18 14Z', 2.5) +
        path(wood, 'M24 26Q33 24 39 31L34 47Q24 51 13 45Z', 2.5) +
        shape(brown, 'M37 32L33 46Q23 49 15 44L28 42Z') +
        path(steel, 'M35 11H53L56 15V24L53 27H35L32 24V15Z') +
        shape(silver, 'M36 12H52L55 16V19H33V16Z') +
        line('M39 16H49M39 22H49M60 19H83', 2.4) +
        dot(28, 34, 2);
      break;
    case 'knife':
      svg =
        `<g transform="rotate(-20 50 27)">` +
        path(dark, 'M6 23H43V32H6L3 28Z', 2.6) +
        shape(steel, 'M7 24H40V26H6Z') +
        line('M14 24L10 31M21 24L17 31M28 24L24 31M35 24L31 31', 2) +
        path(silver, 'M41 20H77L97 18Q84 34 62 34H41Z', 2.5) +
        shape(white, 'M43 29Q63 30 92 21Q80 33 62 33H43Z') +
        shape(steel, 'M42 21H78L94 19L61 26H42Z') +
        line('M51 24H67') +
        path(gold, 'M38 16H44V38H38Z') +
        '</g>';
      break;
    case 'frag':
      svg =
        '<g transform="translate(0 2) rotate(19 49 28)">' +
        path('none', 'M40 12a6 6 0 1 1 -12 0a6 6 0 1 1 12 0Z', 4.8) +
        '<circle cx="34" cy="12" r="6" fill="none" stroke="#dce6ec" stroke-width="2"/>' +
        path(steel, 'M38 9H44V6H55V20H41V13H38Z') +
        path('#608643', 'M40 15H55Q64 22 64 34Q64 49 48 50Q31 49 31 34Q31 22 40 15Z', 2.6) +
        shape('#9fc662', 'M41 16H54Q60 24 56 34Q52 44 34 41Q28 31 41 16Z') +
        shape('#d8eb97', 'M42 17H52L45 30L34 32Q35 22 42 17Z') +
        line('M45 15Q37 31 44 49M51 15Q59 31 52 49M32 31Q47 33 63 31M33 41Q47 43 63 41', 2.3) +
        path(gold, 'M39 15H56L60 22H35Z') +
        path(silver, 'M43 5H57L70 17L72 35L67 36L65 20L54 10H43Z') +
        '</g>';
      break;
    case 'smoke':
      svg =
        '<g transform="translate(0 2) rotate(15 50 27)">' +
        path(steel, 'M41 7H55V18H41Z') +
        path(silver, 'M43 4H58L69 15V34H64V18L55 9H43Z') +
        path(steel, 'M36 14H60V49H36Z', 2.6) +
        shape(silver, 'M38 15H53V48H38Z') +
        shape(white, 'M39 15H44V48H39Z') +
        path('#3ec6de', 'M36 22H60V39H36Z', 1.8) +
        shape('#69eff0', 'M38 23H44V38H38Z') +
        line('M36 17H60M36 46H60M43 9H36', 2.3) +
        shape(white, 'M43 34Q39 30 44 29Q45 23 50 27Q55 26 54 31Q58 35 51 35H44Z') +
        '<circle cx="34" cy="10" r="5" fill="none" stroke="#111a25" stroke-width="4.6"/>' +
        '<circle cx="34" cy="10" r="5" fill="none" stroke="#dce6ec" stroke-width="2"/></g>';
      break;
    default:
      return '';
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 54" style="width:100%;height:100%" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">${svg}</svg>`;
}

/** How a dot looks for each ring, innermost first. Shape and fill differ as well as position, so ring never relies on colour. */
export interface DotStyle {
  circle: string;
  text: string;
}

const STYLES: readonly DotStyle[] = [
  { circle: 'fill-accent stroke-accent', text: 'fill-on-accent' },
  { circle: 'fill-panel stroke-accent stroke-[2.5]', text: 'fill-ink' },
  { circle: 'fill-panel stroke-ink-muted stroke-2 [stroke-dasharray:3_2.5]', text: 'fill-ink' },
  { circle: 'fill-mat stroke-rule-strong stroke-2', text: 'fill-ink-muted' },
];

export const dotStyle = (ringIndex: number): DotStyle => STYLES[ringIndex % STYLES.length];

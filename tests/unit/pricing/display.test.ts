import { content } from '../../../source/src/content';
import { packagePriceLabel } from '../../../source/src/engine/pricing';

const label = (id: string) => packagePriceLabel(content.pricing, id);

describe('packagePriceLabel', () => {
  it('shows a fixed package as its exact price', () => {
    expect(label('discovery-sprint')).toEqual({ lead: '', amount: '$5,000', unit: '', note: 'Fixed price' });
  });

  it('shows a scoped package as a reachable "from" figure, rounded down to $100', () => {
    expect(label('architecture-review')).toMatchObject({ lead: 'From', amount: '$6,900' });
    expect(label('launchpad')).toMatchObject({ lead: 'From', amount: '$13,800' });
  });

  it('shows a subscription per month with its included hours', () => {
    expect(label('care-growth')).toEqual({ lead: '', amount: '$3,200', unit: '/month', note: '24 engineering hours included' });
  });

  it('shows custom work as custom rather than inventing a number', () => {
    expect(label('strategic-advisory')).toMatchObject({ amount: 'Custom', unit: '' });
  });

  it('covers every package in the catalogue without throwing', () => {
    for (const p of content.packages) expect(label(p.id).amount).not.toBe('');
  });
});

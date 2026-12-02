import { describe, expect, it } from 'vitest';
import {
  buildRouteShortLabel,
  extractShortPlaceName,
} from '../../src/shared/location/short-place-name.util.js';

describe('short-place-name.util', () => {
  it('extracts concise locality names from long Google Maps formatted addresses', () => {
    expect(
      extractShortPlaceName('Infopark Kochi, Infopark Road, Kakkanad, Ernakulam, Kerala 682042, India'),
    ).toBe('Infopark Kochi');

    expect(
      extractShortPlaceName('28H7+9W, Edappally, Kochi, Ernakulam, Kerala 682024, India'),
    ).toBe('Edappally');

    expect(
      extractShortPlaceName('No. 42, MG Road, Indiranagar, Bengaluru, Karnataka 560038, India'),
    ).toBe('MG Road');
  });

  it('handles null, empty, and already short place names safely', () => {
    expect(extractShortPlaceName(null)).toBeNull();
    expect(extractShortPlaceName('')).toBeNull();
    expect(extractShortPlaceName('   ')).toBeNull();
    expect(extractShortPlaceName('Kakkanad')).toBe('Kakkanad');
  });

  it('builds routeShortLabel preferring explicit short names over raw addresses', () => {
    expect(
      buildRouteShortLabel(
        'Long Pickup Address, Kakkanad, Kerala 682042, India',
        'Long Drop Address, Edappally, Kerala 682024, India',
        'Infopark Kochi',
        'Lulu Mall',
      ),
    ).toBe('Infopark Kochi -> Lulu Mall');

    expect(
      buildRouteShortLabel(
        '28H7+9W, Kakkanad, Kerala 682042, India',
        'Edappally, Kochi, Kerala 682024, India',
      ),
    ).toBe('Kakkanad -> Edappally');
  });
});

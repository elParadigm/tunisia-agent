import placesData from './tunisia_places_db.json';

const places = placesData.places;

export function retrieve(query, topK = 6) {
  const q = query.toLowerCase();

  const scored = places.map(place => {
    let score = 0;

    // Name match
    if (place.name.toLowerCase().includes(q) || q.includes(place.name.toLowerCase())) score += 10;

    // Region match
    if (place.region.toLowerCase().includes(q)) score += 5;

    // Tag matches
    place.tags?.forEach(tag => {
      if (q.includes(tag.toLowerCase())) score += 3;
    });

    // Intent keywords
    const intents = {
      beach:   ['beach','plage','swimming','sea','coast','island'],
      desert:  ['desert','sahara','dunes','camel','oasis'],
      history: ['history','ruins','roman','ancient','museum','unesco'],
      food:    ['food','eat','dish','restaurant','cuisine','taste'],
      budget:  ['cheap','budget','affordable','low cost','backpack'],
      luxury:  ['luxury','upscale','resort','spa'],
      nature:  ['nature','hiking','forest','mountain','bird'],
      culture: ['culture','medina','mosque','souks','craft','art'],
    };

    for (const [intent, keywords] of Object.entries(intents)) {
      if (keywords.some(kw => q.includes(kw))) {
        const placeText = JSON.stringify(place).toLowerCase();
        if (placeText.includes(intent) || place.tags?.some(t => keywords.includes(t))) score += 4;
      }
    }

    // Budget filter
    if ((q.includes('cheap') || q.includes('budget')) && ['$','$–$$'].includes(place.price_range)) score += 4;
    if ((q.includes('luxury') || q.includes('upscale')) && place.price_range?.includes('$$$')) score += 4;

    // Practical info boost
    const practicalQ = ['transport','how to get','currency','money','weather','when to visit','visa'];
    if (practicalQ.some(p => q.includes(p)) && place.category === 'practical') score += 6;

    return { place, score };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .filter(x => x.score > 0)
    .map(x => x.place);
}

export function buildContext(places) {
  return places.map(p => {
    let ctx = `**${p.name}** (${p.region} | ${p.category} | Price: ${p.price_range || 'varies'})\n`;
    if (p.best_season)         ctx += `Best season: ${p.best_season}\n`;
    if (p.summary)             ctx += `About: ${p.summary.substring(0, 300)}\n`;
    if (p.activities?.length)  ctx += `Activities: ${p.activities.join(', ')}\n`;
    if (p.famous_dishes?.length) ctx += `Food: ${p.famous_dishes.join(', ')}\n`;
    if (p.transport?.length)   ctx += `Getting there: ${p.transport.join(' | ')}\n`;
    if (p.nearby?.length)      ctx += `Nearby: ${p.nearby.join(', ')}\n`;
    return ctx;
  }).join('\n---\n');
}

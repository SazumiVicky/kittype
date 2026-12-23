import { randomInt } from 'node:crypto';

export const sazumi_library = [];

const sazumi_backup = [
  'The night train slipped through the valley without waking a single house.',
  'She kept a jar of sea glass on the windowsill and never explained why.',
  'Good bread needs flour, water, salt, and more patience than most people have.',
  'The old lighthouse has been empty for years, but someone still paints the door.',
  'He learned to cook by burning the same three dishes over and over.',
  'Rain tapped on the roof while the whole street pretended to be asleep.',
  'A quiet room can be louder than a crowded one if you wait long enough.',
  'The map was wrong, which turned out to be the best part of the trip.',
  'Every bicycle in the city seemed to be headed in the same direction.',
  'They planted a lemon tree the week they moved in and argued about it for years.',
  'My neighbor waters the garden at midnight and hums while doing it.',
  'The first draft is only there to give the second one something to fix.',
  'Coffee tastes better when it is made by someone who is not in a hurry.',
  'The river had moved a few meters since the last time anyone measured it.',
  'She could name every star above the farm but not a single street in town.',
  'We found the key under the third stone, exactly where nobody had looked.',
  'A small dog can guard a very large house if it believes in itself.',
  'The museum closes at five, though the guard will usually give you ten more minutes.',
  'He wrote letters by hand because it made him choose his words.',
  'Fog covered the harbor until the boats were only voices and bells.',
  'The best seat in the theater is the one next to someone who laughs early.',
  'Nobody remembers who started the tradition, so nobody knows how to stop it.',
  'The clock in the kitchen runs fast, and the whole family lives by it.',
  'After the storm, the beach was covered in shells and one red shoe.',
  'It takes about a year for a new house to learn your footsteps.',
  'The cat waited by the door as if it had an appointment.',
  'He fixed radios for a living and never listened to one at home.',
  'You can tell a lot about a city from the way people cross the street.',
  'The mountain looks close in the morning and impossible by noon.',
  'She read the last page first and still enjoyed the surprise.',
  'Most of the work is showing up before you feel ready.',
  'The bakery sells out by eight, so the whole block wakes up early.',
  'An empty notebook feels like a promise you have not broken yet.',
  'The wind changed, and every kite in the park turned at once.',
  'They built the bridge in two years and spent ten naming it.',
  'He carried an umbrella every day and lost it the one time it rained.',
  'The orchestra tuned up while the audience was still finding its seats.',
  'Some songs only make sense on long drives with the windows down.',
  'The library smells like dust, paper, and a little bit of winter.',
  'She took the stairs because the elevator had started making jokes.',
  'A good teacher asks the question and then has the courage to wait.',
  'The market was all noise and oranges by the time we arrived.',
  'His handwriting got worse as the ideas got better.',
  'The snow made everything quiet, even the people who never were.',
  'We ate dinner on the floor because the chairs had not arrived.',
  'The satellite passes over twice a day and waves to no one.',
  'Old maps leave blank spaces where the honest people stopped drawing.',
  'The game ended in a tie, and both teams celebrated anyway.',
  'She trained for months to run a race that lasted eleven seconds.',
  'The soup was simple, but he guarded the recipe like a secret.',
  'There is a bench by the lake that belongs to whoever gets there first.',
  'The printer works perfectly until someone actually needs it.',
  'He kept the ticket from a film he could no longer remember.',
  'Bees will fly miles for a good flower and tell everyone about it.',
  'The village has one traffic light and a long list of opinions about it.',
  'She opened the window to hear the street musicians finish their set.',
  'A steady pace will beat a fast start on almost any road.',
  'The desert keeps its water hidden and its stars out in the open.',
  'They repainted the boat blue so it would feel new to the sea.',
  'The answer came to him in the shower, where there was nothing to write on.',
  'Every family has one person who takes all the photos and appears in none.',
  'The tailor could guess your size from the sound of your shoes.',
  'Spring arrived on a Tuesday, and nobody got any work done.',
  'The two chess players had not spoken in years, but they never missed a game.',
  'She packed light, then came home with a suitcase full of books.',
  'The engine coughed twice, thought about it, and finally started.',
  'Paper lanterns drifted over the water until the wind took an interest.',
  'He asked for directions and got a story, two shortcuts, and a sandwich.',
  'The last page of the calendar always seems to turn itself.',
  'Your hands know the keys long before your mind trusts them.',
  'The pilot described the weather as interesting, which worried everyone.',
  'We stayed until the lights came on and the chairs went up.'
];

export function sazumi_createPassage(sazumi_mode, sazumi_duration) {
  const sazumi_goal = sazumi_mode === 'words' ? sazumi_duration : sazumi_duration * 5;
  const sazumi_words = [];
  for (const sazumi_source of [sazumi_library, sazumi_backup]) {
    const sazumi_pool = [...sazumi_source];
    while (sazumi_words.length < sazumi_goal && sazumi_pool.length) {
      const [sazumi_sentence] = sazumi_pool.splice(randomInt(sazumi_pool.length), 1);
      sazumi_words.push(...sazumi_sentence.split(' '));
    }
  }
  return sazumi_words.slice(0, sazumi_goal).join(' ');
}

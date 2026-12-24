import EMPTY_EMAIL_MESSAGE from './sample/empty-email-message';

// FitMyJob change: upstream picks a Waypoint sample or a `#code/` document from the URL
// hash. Here a new editor starts empty; FitMyJob's starting points are in starters.ts.
export default function getConfiguration() {
  return structuredClone(EMPTY_EMAIL_MESSAGE);
}

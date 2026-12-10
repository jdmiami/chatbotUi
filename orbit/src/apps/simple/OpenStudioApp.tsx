import type { AppProps } from '../types';
import { Icon } from '../../ui/Icon';
import './simple.css';

/**
 * Open Studio from Orbit: the open-source picture and video studio lives on its own page (/open),
 * so this window says what it is and opens it. "Start here every time" also makes it the look this
 * device opens in (/choose); Open Studio's back arrow leads to the start screen to pick again.
 */
export default function OpenStudioApp(_: AppProps) {
  return (
    <div className="simple-root ostu-root">
      <div className="ostu-card">
        <h2 className="ostu-title">Open Studio</h2>
        <p className="ostu-line">
          The open-source picture and video studio, running on your AI machine. Tap “AI machine” at its top to pick a GPU and turn it on.
        </p>
        <button type="button" className="btn primary ostu-go" onClick={() => window.location.assign('/open/')}>
          <Icon name="image" size={18} /> Open Studio
        </button>
        <button type="button" className="btn ghost small" onClick={() => window.location.assign('/choose?ui=open')}>
          Start here every time
        </button>
      </div>
    </div>
  );
}

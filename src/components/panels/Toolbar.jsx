// // components/map/MapHeader.jsx
// import React from 'react';
// import { useNavigate } from 'react-router-dom';

// import prospera from '../../assets/logo.jpg';
// // import infra from '../../assets/map-logo.jpeg';
// import '../../styles/home.css';

// export default function MapHeader({ onBack }) {
//   const navigate = useNavigate();
//   const back = onBack || (() => navigate("/"));

//   return (
//     <div className="mh">
//       <button type="button" className="mh-back" onClick={back} aria-label="Back">
//         ‹
//       </button>
//       <div className="mh-logos">
//         <img src={prospera} alt="Prospera Saraswati" className="mh-logo" />
//         <span className="mh-rule" />
//         {/* <img src={infra} alt="Saraswati Infra" className="mh-logo" /> */}
//       </div>
//     </div>
//   );
// }

// components/map/MapHeader.jsx
import { useNavigate } from 'react-router-dom';

import prospera from '../../assets/logo.jpg';
// import infra from '../../assets/map-logo.jpeg';
import '../../styles/home.css';

export default function MapHeader({ onBack, onSheet }) {
  const navigate = useNavigate();
  const back = onBack || (() => navigate("/"));

  return (
    <div className="mh">
      <button type="button" className="mh-back" onClick={back} aria-label="Back">
        ‹
      </button>
      <div className="mh-logos">
        <img src={prospera} alt="Prospera Saraswati" className="mh-logo" />
        <span className="mh-rule" />
        {/* <img src={infra} alt="Saraswati Infra" className="mh-logo" /> */}
      </div>
      {onSheet && (
        <button
          type="button" className="mh-sheet" onClick={onSheet}
          title="Layout plan" aria-label="Layout plan"
        >
          <svg
            width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"
            stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
          >
            <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
            <path d="M14 3v5h5M9 13h6M9 17h6" />
          </svg>
        </button>
      )}
    </div>
  );
}
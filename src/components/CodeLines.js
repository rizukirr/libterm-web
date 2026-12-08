import React from 'react';
import {Highlight} from 'prism-react-renderer';
import {usePrismTheme} from '@docusaurus/theme-common';

// C highlighted with the docs' own prism theme, one element per line so a caller can
// mark lines (the scroll story lights the line that is playing).
export default function CodeLines({code, active = []}) {
  const theme = usePrismTheme();
  return (
    <Highlight code={code} language="c" theme={theme}>
      {({tokens, getTokenProps}) => (
        <pre>
          <code>
            {tokens.map((line, i) => (
              <span key={i} className={`code-line${active.includes(i) ? ' is-on' : ''}`}>
                {line.map((token, k) => {
                  const {key, ...props} = getTokenProps({token, key: k});
                  return <span key={k} {...props} />;
                })}
                {'\n'}
              </span>
            ))}
          </code>
        </pre>
      )}
    </Highlight>
  );
}

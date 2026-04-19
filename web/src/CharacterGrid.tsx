import { useQuery } from "urql";
import type { CharacterLite } from "./App";
import { CornerFiligree, StatSigil } from "./components/Filigree";

const CHARACTERS_QUERY = /* GraphQL */ `
  query Characters {
    characters {
      id
      name
      title
      portraitUrl
      stats {
        totalMessages
      }
    }
  }
`;

type Data = {
  characters: (CharacterLite & {
    stats: { totalMessages: number };
  })[];
};

export default function CharacterGrid({
  onSelect,
}: {
  onSelect: (c: CharacterLite) => void;
}) {
  const [{ data, fetching, error }] = useQuery<Data>({
    query: CHARACTERS_QUERY,
  });

  if (fetching) return <div className="loading">Summoning the hall...</div>;
  if (error) return <div className="error">Error: {error.message}</div>;
  if (!data) return null;

  return (
    <div className="grid">
      {data.characters.map((c) => (
        <button
          key={c.id}
          className="card"
          onClick={() => onSelect(c)}
          aria-label={`Speak with ${c.name}`}
        >
          <div className="card-frame">
            <CornerFiligree corner="tl" className="card-corner tl" />
            <CornerFiligree corner="tr" className="card-corner tr" />
            <CornerFiligree corner="bl" className="card-corner bl" />
            <CornerFiligree corner="br" className="card-corner br" />
            <div className="card-banner">
              <span className="card-name">{c.name}</span>
            </div>
            <div className="card-portrait-frame">
              <img
                className="card-portrait"
                src={c.portraitUrl}
                alt={c.name}
                loading="lazy"
              />
            </div>
            <div className="card-title">{c.title}</div>
            <div className="card-footer">
              <span className="card-stat">
                <span className="card-stat-svg">
                  <StatSigil />
                </span>
                {c.stats.totalMessages}
              </span>
              <span className="card-cta">Speak</span>
            </div>
          </div>
        </button>
      ))}
    </div>
  );
}

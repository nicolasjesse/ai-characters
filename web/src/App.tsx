import { useState } from "react";
import CharacterGrid from "./CharacterGrid";
import ChatView from "./ChatView";
import { OrnamentDivider } from "./components/Filigree";

export type CharacterLite = {
  id: string;
  name: string;
  title: string;
  portraitUrl: string;
};

export default function App() {
  const [selected, setSelected] = useState<CharacterLite | null>(null);

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">The Hall of Voices</h1>
        <OrnamentDivider className="app-divider" />
        <p className="app-subtitle">
          Choose one. They are waiting to speak with you.
        </p>
      </header>

      {selected ? (
        <ChatView
          character={selected}
          onBack={() => setSelected(null)}
        />
      ) : (
        <CharacterGrid onSelect={setSelected} />
      )}
    </div>
  );
}

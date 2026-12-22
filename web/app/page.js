import Chat from './Chat';

export default function Home() {
  return (
    <>
      <h1>WhatsApp simulator</h1>
      <p className="muted">Type what a shopkeeper would say, for example "cheeni 50 kilo stock mein daalo" or "Aaj 10 kilo cheeni 180 rupay kilo ke hisaab se bechi hai".</p>
      <Chat />
    </>
  );
}

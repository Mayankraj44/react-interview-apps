const Lights = ({ color, on, label, onClick }) => {
  return (
    <button
      type="button"
      aria-label={`Switch to ${label}`}
      aria-pressed={on}
      onClick={onClick}
      className={`lights ${on ? "lights-on" : ""}`}
      style={{ "--lamp": color }}
    />
  );
};

export default Lights;

const T = THREE;
const LEAN = -0.45;

/** { group, rim }: the "rim" turns, the group leans towards the driver. */
function makeSteeringWheel(spec, seat, { chrome }) {
  const bakelite = new T.MeshStandardMaterial({
    color: spec.look.model === 'saloon' ? '#cfc5aa' : '#1b1714',
    roughness: 0.32,
  });
  const button = new T.CylinderGeometry(0.02, 0.02, 0.008, 20).rotateX(Math.PI / 2);
  const collar = new T.TorusGeometry(0.0225, 0.0022, 8, 28).translate(0, -0.012, 0.0165);
  const lowSpoke = new T.CylinderGeometry(0.007, 0.007, 0.18, 8).translate(0, -0.1, -0.006);
  const ring = new T.TorusGeometry(0.19, 0.0115, 12, 64);
  const spokes = new T.CylinderGeometry(0.007, 0.007, 0.37, 8).rotateZ(Math.PI / 2);
  const hub = new T.CylinderGeometry(0.034, 0.04, 0.03, 24).rotateX(Math.PI / 2);
  const post = new T.Mesh(hub, bakelite);
  post.position.y = -0.012;
  const rim = new T.Group();
  rim.add(
    new T.Mesh(button.translate(0, -0.012, 0.017), bakelite),
    new T.Mesh(collar, chrome),
    new T.Mesh(lowSpoke, chrome),
    new T.Mesh(ring, bakelite),
    new T.Mesh(spokes.translate(0, -0.012, -0.006), chrome),
    post,
  );
  const group = new T.Group();
  group.add(rim);
  group.position.set(-seat.side, seat.wheelHeight, seat.wheel);
  group.rotation.x = LEAN;
  return { group, rim };
}

export { makeSteeringWheel };

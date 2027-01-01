meta:
  id: skymind_rx
  endian: le
  title: "SkyMind — enveloppe des messages reçus"
doc: |
  Schéma de lecture limité aux messages de la capture du 12 novembre.
  Les champs métier et le contenu du message ne sont pas interprétés.
seq:
  - id: marker
    contents: [0x55]
  - id: size_and_version
    type: u2
  - id: reserved_header
    size: 3
  - id: sequence
    type: u2
instances:
  declared_size:
    value: size_and_version & 1023

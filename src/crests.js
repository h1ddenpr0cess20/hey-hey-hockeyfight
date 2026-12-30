/** The Amethysts' cut stone, on the same canvas patches the engine fits to the jersey and helmet. */
export function paintGem(canvas, { Crest, Numbers, Jersey }) {
  const g = canvas.getContext('2d');
  g.save();
  g.scale(canvas.width / 100, canvas.height / 100);
  g.clearRect(0, 0, 100, 100);
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(7, 37); g.lineTo(26, 13); g.lineTo(74, 13); g.lineTo(93, 37);
  g.lineTo(50, 89); g.closePath();
  g.fillStyle = Crest;
  g.fill();
  g.strokeStyle = Numbers;
  g.lineWidth = 9;
  g.stroke();
  g.strokeStyle = Jersey;
  g.lineWidth = 3;
  g.stroke();
  g.beginPath();
  g.moveTo(7, 37); g.lineTo(93, 37);
  g.moveTo(26, 13); g.lineTo(33, 37); g.lineTo(50, 89); g.lineTo(67, 37);
  g.lineTo(74, 13); g.moveTo(33, 37); g.lineTo(50, 13); g.lineTo(67, 37);
  g.stroke();
  g.restore();
}

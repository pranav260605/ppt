// One webcam stream for the whole app (never restarted between scenes).
export class Camera {
  constructor(video) { this.video = video; this.stream = null; this.on = false; this.onLost = () => {}; }
  async start() {
    if (this.on) return;
    this.stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false });
    this.stream.getVideoTracks()[0].addEventListener('ended', () => { this.on = false; this.onLost(); });
    this.video.srcObject = this.stream;
    this.video.muted = true; this.video.playsInline = true;
    await this.video.play();
    this.on = true;
  }
  stop() {
    this.stream?.getTracks().forEach(t => t.stop());
    this.stream = null; this.video.srcObject = null; this.on = false;
  }
}

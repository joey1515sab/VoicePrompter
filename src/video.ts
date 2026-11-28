import { state } from './state';
import { els } from './elements';
import { scrollToCurrent } from './render';

// Mirror the preview only for the front ('user') camera, like a selfie view.
// The rear camera should show a true (non-mirrored) image.
function applyCameraMirror(): void {
    els.videoPreview.style.transform =
        state.facingMode === 'user' ? 'scaleX(-1)' : 'none';
}

export function getMediaConstraints(): MediaStreamConstraints {
    // Request sensor dimensions. Safari applies the phone orientation to the stream.
    const videoConstraints: MediaTrackConstraints = {
        width: { ideal: 3840 },
        height: { ideal: 2160 },
        frameRate: { ideal: 30 },
    };
    
    if (state.selectedVideoDeviceId) {
        videoConstraints.deviceId = state.selectedVideoDeviceId;
    } else {
        videoConstraints.facingMode = state.facingMode;
    }

    const audioConstraints: any = state.selectedAudioDeviceId
        ? { deviceId: state.selectedAudioDeviceId }
        : true;

    return {
        video: videoConstraints,
        audio: audioConstraints
    };
}

export async function enterVideoMode(): Promise<boolean> {
    let stream: MediaStream | undefined;
    try {
        // Always start on the front-facing camera unless a specific camera is chosen.
        if (!state.selectedVideoDeviceId) {
            state.facingMode = 'user';
        }
        stream = await navigator.mediaDevices.getUserMedia(getMediaConstraints());
        if (els.prompterContainer.classList.contains('hidden')) {
            stream.getTracks().forEach(track => track.stop());
            return false;
        }

        // Attach stream to video preview
        els.videoPreview.srcObject = stream;
        els.videoPreview.muted = true;
        applyCameraMirror();
        await els.videoPreview.play();
        updateCameraQuality(stream);
        state.mediaStream = stream;
        state.isVideoMode = true;
        state.videoLayoutMode = 'lens';

        // Show video UI
        els.videoContainer.classList.remove('hidden');
        els.videoControls.classList.remove('hidden');

        applyVideoLayout();

        setTimeout(() => {
            scrollToCurrent();
        }, 50);

        if (/Android/i.test(navigator.userAgent)) {
            els.androidVideoWarning.classList.remove('hidden');
        }

        (window as any).umami?.track('video-mode-enter');
        return true;
    } catch (err) {
        stream?.getTracks().forEach(track => track.stop());
        els.videoPreview.srcObject = null;
        console.error('Failed to access camera:', err);
        return false;
    }
}

export async function flipCamera(): Promise<void> {
    if (!state.isVideoMode) return;
    // Swapping the camera mid-recording would invalidate the MediaRecorder's
    // stream, so block it while recording is in progress.
    if (state.isRecording) return;

    const previous = state.facingMode;
    state.facingMode = previous === 'user' ? 'environment' : 'user';

    // Clear custom device selection when manual flip button is pressed
    state.selectedVideoDeviceId = null;
    if (els.videoDeviceSelect) els.videoDeviceSelect.value = '';

    try {
        const stream = await navigator.mediaDevices.getUserMedia(getMediaConstraints());

        // Tear down the old stream only after the new one is acquired.
        if (state.mediaStream) {
            state.mediaStream.getTracks().forEach(track => track.stop());
        }
        state.mediaStream = stream;
        els.videoPreview.srcObject = stream;
        applyCameraMirror();
        await els.videoPreview.play();
        updateCameraQuality(stream);

        (window as any).umami?.track('video-flip-camera', { facing: state.facingMode });
    } catch (err) {
        // Device may not have the requested camera — revert.
        console.error('Failed to switch camera:', err);
        state.facingMode = previous;
        alert('Não foi possível trocar de câmera.');
    }
}

function updateCameraQuality(stream: MediaStream): void {
    const quality = document.getElementById('cameraQuality')!;
    const settings = stream.getVideoTracks()[0]?.getSettings();
    const width = els.videoPreview.videoWidth || settings?.width;
    const height = els.videoPreview.videoHeight || settings?.height;
    const frameRate = settings?.frameRate;
    const resolution = width && height ? `${width} × ${height}` : '';
    quality.textContent = [resolution, frameRate ? `${Math.round(frameRate)} fps` : '']
        .filter(Boolean).join(' · ');
}

export function exitVideoMode(): void {
    // Stop recording if active
    if (state.isRecording) {
        stopRecording();
    }

    // Stop all media tracks
    if (state.mediaStream) {
        state.mediaStream.getTracks().forEach(track => track.stop());
        state.mediaStream = null;
    }

    // Reset video element
    els.videoPreview.srcObject = null;

    // Hide video UI
    els.videoContainer.classList.add('hidden');
    els.videoControls.classList.add('hidden');

    // Remove layout classes
    els.prompterContainer.classList.remove('video-mode-split', 'video-mode-overlay', 'video-mode-lens');

    setTimeout(() => {
        scrollToCurrent();
    }, 50);

    state.isVideoMode = false;
    state.isRecording = false;
    state.mediaRecorder = null;

    // Update button states
    els.videoRecordBtn.classList.remove('hidden');
    els.videoStopBtn.classList.add('hidden');
    els.videoRecordingIndicator.classList.add('hidden');
    const dock = document.getElementById('mainControlsDock');
    if (dock) { dock.style.opacity = ''; }

    (window as any).umami?.track('video-mode-exit');
}

export function toggleVideoLayout(): void {
    state.videoLayoutMode = nextVideoLayout[state.videoLayoutMode];
    applyVideoLayout();
    
    setTimeout(() => {
        scrollToCurrent();
    }, 50);

    (window as any).umami?.track('video-layout-toggle', { layout: state.videoLayoutMode });
}

const nextVideoLayout = {
    lens: 'split',
    split: 'overlay',
    overlay: 'lens',
} as const;

function applyVideoLayout(): void {
    els.prompterContainer.classList.remove('video-mode-split', 'video-mode-overlay', 'video-mode-lens');

    const layout = state.videoLayoutMode;
    const nextLayout = nextVideoLayout[layout];
    const labels = { lens: 'Perto da lente', split: 'Tela dividida', overlay: 'Sobrepor' };

    els.prompterContainer.classList.add(`video-mode-${layout}`);
    els.videoLayoutToggleBtn.textContent = labels[nextLayout];
    els.videoLayoutToggleBtn.title = labels[nextLayout];
    els.scrollContainer.style.backgroundColor = layout === 'split' ? state.config.bgColor : '';
}

export function startRecording(): void {
    if (!state.mediaStream) return;

    const recordedChunks: Blob[] = [];

    // Prefer MP4 with H.264 (supported in Chrome 120+, Safari)
    // Fall back to WebM if MP4 is not available
    const mimeTypes = [
        'video/mp4;codecs=avc1,opus',
        'video/mp4;codecs=avc1',
        'video/mp4',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm'
    ];

    let selectedMimeType = '';
    for (const mt of mimeTypes) {
        if (MediaRecorder.isTypeSupported(mt)) {
            selectedMimeType = mt;
            break;
        }
    }

    try {
        state.mediaRecorder = selectedMimeType
            ? new MediaRecorder(state.mediaStream, { mimeType: selectedMimeType })
            : new MediaRecorder(state.mediaStream);
    } catch (e) {
        state.mediaRecorder = new MediaRecorder(state.mediaStream);
    }

    const recorder = state.mediaRecorder;
    recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
            recordedChunks.push(event.data);
        }
    };

    recorder.onstop = () => downloadRecording(recordedChunks, recorder.mimeType);

    state.mediaRecorder.start(1000); // Collect data every second
    state.isRecording = true;

    // Update UI
    els.videoRecordBtn.classList.add('hidden');
    els.videoStopBtn.classList.remove('hidden');
    els.videoRecordingIndicator.classList.remove('hidden');
    const dock = document.getElementById('mainControlsDock');
    if (dock) dock.style.opacity = (state.config.dockOpacity / 100).toString();

    (window as any).umami?.track('video-record-start');
}

export function stopRecording(): void {
    if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
        state.mediaRecorder.stop();
    }
    state.isRecording = false;

    // Update UI
    els.videoRecordBtn.classList.remove('hidden');
    els.videoStopBtn.classList.add('hidden');
    els.videoRecordingIndicator.classList.add('hidden');
    const dock = document.getElementById('mainControlsDock');
    if (dock) { dock.style.opacity = ''; }

    (window as any).umami?.track('video-record-stop');
}

function downloadRecording(recordedChunks: Blob[], actualMime: string): void {
    if (recordedChunks.length === 0) return;

    // Determine file extension from the actual mimeType used
    const isMP4 = actualMime.includes('mp4');
    const extension = isMP4 ? 'mp4' : 'webm';
    const blobType = isMP4 ? 'video/mp4' : 'video/webm';

    const blob = new Blob(recordedChunks, { type: blobType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');

    const now = new Date();
    const timestamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}-${String(now.getMinutes()).padStart(2, '0')}`;
    a.download = `voiceprompter-recording-${timestamp}.${extension}`;

    a.href = url;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    // Cleanup
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type VisitorPlatform = 'ios' | 'android' | 'mac' | 'linux' | 'windows' | 'other';
export type NativePromoPlatform = 'ios' | 'android' | 'mac';

export interface NativePromoPair {
    line1: string;
    line2: string;
    rotating: string[];
}

export interface NativePromo {
    platform: NativePromoPlatform;
    title: string;
    href: string;
    analyticsEvent: string;
    pairs: NativePromoPair[];
}

interface NavigatorPlatformData {
    userAgent: string;
    platform: string;
    maxTouchPoints: number;
}

const NATIVE_PROMOS: Record<NativePromoPlatform, NativePromo> = {
    ios: {
        platform: 'ios',
        title: 'Ver app para iOS',
        href: '/ios/',
        analyticsEvent: 'settings-banner-ios',
        pairs: [
            {
                line1: 'Rolagem por voz',
                line2: 'Acompanha ',
                rotating: ['pausas', 'improvisos', 'trechos pulados', 'mudanças de ritmo']
            },
            {
                line1: 'Leia sobre outros apps ou grave em 4K',
                line2: 'Para ',
                rotating: ['Reels', 'TikTok', 'YouTube Shorts', 'transmissões ao vivo']
            }
        ]
    },
    android: {
        platform: 'android',
        title: 'Ver app para Android',
        href: '/android/',
        analyticsEvent: 'settings-banner-android',
        pairs: [
            {
                line1: 'Rolagem por voz',
                line2: 'Acompanha ',
                rotating: ['pausas', 'improvisos', 'trechos pulados', 'mudanças de ritmo']
            },
            {
                line1: 'Leia sobre outros apps ou grave em 4K',
                line2: 'Para ',
                rotating: ['Reels', 'TikTok', 'YouTube Shorts', 'transmissões ao vivo']
            }
        ]
    },
    mac: {
        platform: 'mac',
        title: 'Ver app para macOS',
        href: '/mac/',
        analyticsEvent: 'settings-banner-mac',
        pairs: [
            {
                line1: 'Rolagem por voz',
                line2: 'Acompanha ',
                rotating: ['pausas', 'improvisos', 'trechos pulados', 'mudanças de ritmo']
            },
            {
                line1: 'Leia ao compartilhar a tela',
                line2: 'Para ',
                rotating: ['chamadas de vídeo', 'demonstrações', 'entrevistas', 'apresentações']
            },
            {
                line1: 'Leia ao gravar a tela',
                line2: 'Para ',
                rotating: ['vídeos no Loom', 'vídeos no YouTube', 'tutoriais', 'demonstrações']
            }
        ]
    }
};

export function detectVisitorPlatform(
    navigatorData: NavigatorPlatformData = navigator
): VisitorPlatform {
    const { userAgent, platform, maxTouchPoints } = navigatorData;

    if (/iPad|iPhone|iPod/i.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1)) {
        return 'ios';
    }
    if (/Android/i.test(userAgent)) {
        return 'android';
    }
    if (/Mac/i.test(platform) || /Macintosh|Mac OS X/i.test(userAgent)) {
        return 'mac';
    }
    if (/Linux/i.test(platform) || /Linux/i.test(userAgent)) {
        return 'linux';
    }
    if (/Win/i.test(platform) || /Windows/i.test(userAgent)) {
        return 'windows';
    }
    return 'other';
}

export function getNativePromo(visitorPlatform: VisitorPlatform): NativePromo {
    if (visitorPlatform === 'ios') return NATIVE_PROMOS.ios;
    if (visitorPlatform === 'android') return NATIVE_PROMOS.android;
    return NATIVE_PROMOS.mac;
}

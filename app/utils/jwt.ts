export const JwtDecoder = {
    decode: (token: string): any => {
        try {
            const parts = token.split('.');
            if (parts.length !== 3) throw new Error('JWT is malformed');
            return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf-8'));
        } catch {
            throw new Error('JWT decoding failed');
        }
    },
    extractTenant: (accessToken: string): string => {
        const payload = JwtDecoder.decode(accessToken);
        if (!payload?.aud) throw new Error('JWT is malformed');
        const aud = payload.aud;
        if (typeof aud === 'string') {
            if (aud.includes('http')) return aud;
            return `https://${aud}.onlyoffice.com`;
        }

        if (Array.isArray(aud) && aud.length > 0) {
            const first = aud[0];
            if (first.includes('http')) return first;
            return `https://${first}.onlyoffice.com`;
        }

        throw new Error('JWT aud is malformed');
    }
}

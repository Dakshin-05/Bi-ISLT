function IsUUID(input: string, strict: boolean = true): boolean {
    if (typeof input !== 'string') return false;

    // Basic regular expression for UUID v4
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    // Additional checks for strict mode
    if (strict) {
        // Checking for case and hyphens
        return uuidPattern.test(input) &&
            (input === input.toLowerCase() || input === input.toUpperCase());
    }

    // Non-strict mode: ignores case and hyphens
    const normalized = input.replace(/[^0-9a-f]/gi, '');
    return normalized.length === 32 &&
        parseInt(normalized.substring(12, 16), 16) === 4;
}
export { IsUUID }
// Fixed infrastructure signal only; never carries SQL, credentials or causes.
export class SessionAvailabilityError extends Error{
 constructor(){super('SESSION_TEMPORARILY_UNAVAILABLE');this.name='SessionAvailabilityError';}
}

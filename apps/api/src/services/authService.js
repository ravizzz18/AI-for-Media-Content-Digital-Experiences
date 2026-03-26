import { OAuth2Client } from "google-auth-library";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

const googleClient = new OAuth2Client();

function requiredEnvironmentValue(name) {
	const value = process.env[name];
	if (!value) {
		throw new Error(`${name} is required`);
	}
	return value;
}

export async function verifyGoogleCredential(credential) {
	const audience = requiredEnvironmentValue("GOOGLE_CLIENT_ID");
	const ticket = await googleClient.verifyIdToken({
		idToken: credential,
		audience
	});

	const payload = ticket.getPayload();
	if (!payload?.email || !payload?.sub) {
		throw new Error("Invalid Google account payload");
	}

	return {
		id: payload.sub,
		email: payload.email,
		name: payload.name ?? "Contentify User",
		picture: payload.picture ?? null
	};
}

export function createAppSession(user) {
	const secret = requiredEnvironmentValue("APP_JWT_SECRET");
	const token = jwt.sign(
		{
			sub: user.id,
			email: user.email,
			name: user.name
		},
		secret,
		{ expiresIn: "12h" }
	);

	return {
		token,
		expiresIn: "12h"
	};
}

export async function hashPassword(password) {
	return bcrypt.hash(password, 12);
}

export async function comparePassword(password, hash) {
	return bcrypt.compare(password, hash);
}

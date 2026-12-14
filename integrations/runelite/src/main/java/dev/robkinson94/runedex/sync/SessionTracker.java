package dev.robkinson94.runedex.sync;

import net.runelite.api.GameState;

/**
 * Turns game-state changes into session boundaries (ADR-001 spike findings):
 * a session starts only on LOGGING_IN followed by LOGGED_IN; a bare LOADING then LOGGED_IN is a
 * loading screen inside the same session. Logout is detected from the game state, never from the
 * account hash, which is not reset to -1 after logging out.
 */
final class SessionTracker
{
	enum Transition
	{
		NONE,
		SESSION_STARTED,
		SESSION_ENDED
	}

	private boolean loggingIn;
	private boolean active;

	Transition onGameState(GameState state)
	{
		switch (state)
		{
			case LOGGING_IN:
				loggingIn = true;
				return Transition.NONE;
			case LOGGED_IN:
				if (loggingIn && !active)
				{
					loggingIn = false;
					active = true;
					return Transition.SESSION_STARTED;
				}
				loggingIn = false;
				return Transition.NONE;
			case LOGIN_SCREEN:
			case LOGIN_SCREEN_AUTHENTICATOR:
				loggingIn = false;
				if (active)
				{
					active = false;
					return Transition.SESSION_ENDED;
				}
				return Transition.NONE;
			default:
				return Transition.NONE;
		}
	}

	boolean isActive()
	{
		return active;
	}

	void reset()
	{
		loggingIn = false;
		active = false;
	}
}

package dev.robkinson94.runedex.sync;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import dev.robkinson94.runedex.sync.SessionTracker.Transition;
import net.runelite.api.GameState;
import org.junit.Test;

public class SessionTrackerTest
{
	@Test
	public void loginSequenceStartsASession()
	{
		SessionTracker tracker = new SessionTracker();
		assertEquals(Transition.NONE, tracker.onGameState(GameState.LOGIN_SCREEN));
		assertEquals(Transition.NONE, tracker.onGameState(GameState.LOGGING_IN));
		assertEquals(Transition.NONE, tracker.onGameState(GameState.LOADING));
		assertEquals(Transition.SESSION_STARTED, tracker.onGameState(GameState.LOGGED_IN));
		assertTrue(tracker.isActive());
	}

	@Test
	public void loadingScreensDoNotStartNewSessions()
	{
		// Observed in the spike: LOADING -> LOGGED_IN on region changes without logging out.
		SessionTracker tracker = loggedIn();
		assertEquals(Transition.NONE, tracker.onGameState(GameState.LOADING));
		assertEquals(Transition.NONE, tracker.onGameState(GameState.LOGGED_IN));
		assertTrue(tracker.isActive());
	}

	@Test
	public void loggedInWithoutLoggingInIsIgnored()
	{
		// e.g. the plugin starting while already in game: no session until a real login.
		SessionTracker tracker = new SessionTracker();
		assertEquals(Transition.NONE, tracker.onGameState(GameState.LOGGED_IN));
		assertFalse(tracker.isActive());
	}

	@Test
	public void loginScreenEndsTheSession()
	{
		SessionTracker tracker = loggedIn();
		assertEquals(Transition.SESSION_ENDED, tracker.onGameState(GameState.LOGIN_SCREEN));
		assertFalse(tracker.isActive());
		assertEquals(Transition.NONE, tracker.onGameState(GameState.LOGIN_SCREEN));
	}

	@Test
	public void worldHopKeepsTheSession()
	{
		SessionTracker tracker = loggedIn();
		assertEquals(Transition.NONE, tracker.onGameState(GameState.HOPPING));
		assertEquals(Transition.NONE, tracker.onGameState(GameState.LOADING));
		assertEquals(Transition.NONE, tracker.onGameState(GameState.LOGGED_IN));
		assertTrue(tracker.isActive());
	}

	@Test
	public void aSecondLoginAfterLogoutStartsANewSession()
	{
		SessionTracker tracker = loggedIn();
		tracker.onGameState(GameState.LOGIN_SCREEN);
		tracker.onGameState(GameState.LOGGING_IN);
		assertEquals(Transition.SESSION_STARTED, tracker.onGameState(GameState.LOGGED_IN));
	}

	private static SessionTracker loggedIn()
	{
		SessionTracker tracker = new SessionTracker();
		tracker.onGameState(GameState.LOGGING_IN);
		tracker.onGameState(GameState.LOGGED_IN);
		return tracker;
	}
}

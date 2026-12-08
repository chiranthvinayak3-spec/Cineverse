package com.cineverse.jme3;

import com.jme3.math.ColorRGBA;

/**
 * Configurable constants for auditorium proportions, seating layout, and materials.
 */
public final class TheatreConfig {
    private TheatreConfig() {}

    // Seating & Tier Dimensions
    public static final int ROW_COUNT = 10;
    public static final int SEATS_PER_ROW = 16;
    public static final float SEAT_SPACING = 0.88f;
    public static final float ROW_SPACING = 1.35f;
    public static final float STEP_HEIGHT = 0.36f;
    public static final float ROW_CURVE_STRENGTH = 0.018f; // Gentle stadium curve
    public static final float AISLE_LEFT_OFFSET = 2.6f;    // Clean dark walkway on lower-left

    // Auditorium Hall Dimensions
    public static final float HALL_WIDTH = 20.0f;
    public static final float HALL_DEPTH = 20.0f;
    public static final float HALL_HEIGHT = 9.5f;

    // Color Palette
    public static final ColorRGBA SEAT_RED = new ColorRGBA(0.62f, 0.06f, 0.09f, 1.0f);
    public static final ColorRGBA SEAT_CENTER_CHARCOAL = new ColorRGBA(0.14f, 0.11f, 0.11f, 1.0f);
    public static final ColorRGBA ARMREST_BLACK = new ColorRGBA(0.05f, 0.05f, 0.06f, 1.0f);
    public static final ColorRGBA CARPET_GREY = new ColorRGBA(0.22f, 0.23f, 0.25f, 1.0f);
    public static final ColorRGBA FLOOR_DARK = new ColorRGBA(0.04f, 0.04f, 0.05f, 1.0f);
    public static final ColorRGBA WALL_CHARCOAL = new ColorRGBA(0.06f, 0.06f, 0.075f, 1.0f);
    public static final ColorRGBA STEP_LIGHT_RED = new ColorRGBA(1.0f, 0.12f, 0.10f, 1.0f);
    public static final ColorRGBA ACOUSTIC_RING_RED = new ColorRGBA(0.70f, 0.08f, 0.10f, 1.0f);
}

package com.cineverse.jme3;

import com.jme3.app.SimpleApplication;
import com.jme3.math.ColorRGBA;
import com.jme3.system.AppSettings;

/**
 * Main jMonkeyEngine 3 application for the 3D Cinema Auditorium interior.
 */
public class TheatreSceneApp extends SimpleApplication {

    public static void main(String[] args) {
        TheatreSceneApp app = new TheatreSceneApp();
        AppSettings settings = new AppSettings(true);
        settings.setTitle("CINEVERSE — jME3 Cinema Auditorium");
        settings.setResolution(1280, 720);
        settings.setSamples(4);
        app.setSettings(settings);
        app.setShowSettings(false);
        app.start();
    }

    @Override
    public void simpleInitApp() {
        viewPort.setBackgroundColor(new ColorRGBA(0.02f, 0.02f, 0.03f, 1.0f));

        rootNode.attachChild(new SeatingBuilder(assetManager).build());
        rootNode.attachChild(new AcousticWallBuilder(assetManager).build());
        new LightingSetup().apply(rootNode, assetManager);
        new CameraRig().setup(cam, flyCam);
    }
}

package com.cineverse.jme3;

import com.jme3.asset.AssetManager;
import com.jme3.light.AmbientLight;
import com.jme3.light.PointLight;
import com.jme3.light.SpotLight;
import com.jme3.material.Material;
import com.jme3.math.ColorRGBA;
import com.jme3.math.FastMath;
import com.jme3.math.Vector3f;
import com.jme3.scene.Geometry;
import com.jme3.scene.Node;
import com.jme3.scene.shape.Sphere;

/**
 * Configures dim moody cinema lighting, warm-red accent bounce, and ceiling recessed spotlights.
 */
public class LightingSetup {

    public void apply(Node rootNode, AssetManager assetManager) {
        // Dim moody cinema ambient
        AmbientLight ambient = new AmbientLight();
        ambient.setColor(new ColorRGBA(0.22f, 0.16f, 0.16f, 1.0f));
        rootNode.addLight(ambient);

        // Warm-red accent bounce from seats and step lights
        PointLight redBounce = new PointLight();
        redBounce.setPosition(new Vector3f(2.0f, 2.2f, 6.5f));
        redBounce.setColor(new ColorRGBA(0.85f, 0.15f, 0.15f, 1.0f));
        redBounce.setRadius(18.0f);
        rootNode.addLight(redBounce);

        // Ceiling recessed/track spotlights + pinpoint light flares
        Material bulbMat = new Material(assetManager, "Common/MatDefs/Misc/Unshaded.j3md");
        bulbMat.setColor("Color", new ColorRGBA(1.0f, 0.92f, 0.80f, 1.0f));

        float[][] spotPositions = {
                {-4.5f, TheatreConfig.HALL_HEIGHT - 0.25f, 6.5f},
                {0.0f, TheatreConfig.HALL_HEIGHT - 0.25f, 9.5f},
                {4.5f, TheatreConfig.HALL_HEIGHT - 0.25f, 12.5f},
                {-6.0f, TheatreConfig.HALL_HEIGHT - 0.25f, 11.0f}
        };

        for (int i = 0; i < spotPositions.length; i++) {
            Vector3f pos = new Vector3f(spotPositions[i][0], spotPositions[i][1], spotPositions[i][2]);
            SpotLight spot = new SpotLight();
            spot.setPosition(pos);
            spot.setDirection(new Vector3f(-0.15f, -0.95f, 0.1f).normalizeLocal());
            spot.setColor(new ColorRGBA(0.95f, 0.82f, 0.72f, 1.0f).mult(1.35f));
            spot.setSpotRange(22.0f);
            spot.setSpotInnerAngle(14f * FastMath.DEG_TO_RAD);
            spot.setSpotOuterAngle(34f * FastMath.DEG_TO_RAD);
            rootNode.addLight(spot);

            Geometry bulb = new Geometry("CeilingBulb-" + i, new Sphere(10, 10, 0.08f));
            bulb.setMaterial(bulbMat);
            bulb.setLocalTranslation(pos);
            rootNode.attachChild(bulb);
        }
    }
}

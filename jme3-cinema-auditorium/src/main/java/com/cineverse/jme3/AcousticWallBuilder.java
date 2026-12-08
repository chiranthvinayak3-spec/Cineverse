package com.cineverse.jme3;

import com.jme3.asset.AssetManager;
import com.jme3.material.Material;
import com.jme3.math.ColorRGBA;
import com.jme3.math.FastMath;
import com.jme3.math.Quaternion;
import com.jme3.math.Vector3f;
import com.jme3.scene.Geometry;
import com.jme3.scene.Node;
import com.jme3.scene.shape.Box;
import com.jme3.scene.shape.Cylinder;
import com.jme3.scene.shape.Torus;

/**
 * Builds deep charcoal acoustic walls, dark ceiling, concentric red circular/ring acoustic panels
 * on the upper-left wall, black surround speakers, and rear metallic entry/exit door.
 */
public class AcousticWallBuilder {

    private final AssetManager assetManager;

    public AcousticWallBuilder(AssetManager assetManager) {
        this.assetManager = assetManager;
    }

    public Node build() {
        Node wallsRoot = new Node("AcousticWallsRoot");

        Material wallMat = createLitMat(TheatreConfig.WALL_CHARCOAL, 0.92f);
        Material ceilingMat = createLitMat(new ColorRGBA(0.03f, 0.03f, 0.035f, 1f), 0.95f);
        Material ringRedMat = createLitMat(TheatreConfig.ACOUSTIC_RING_RED, 0.72f);
        Material speakerBlackMat = createLitMat(new ColorRGBA(0.04f, 0.04f, 0.05f, 1f), 0.45f);
        Material doorMetalMat = createLitMat(new ColorRGBA(0.11f, 0.12f, 0.14f, 1f), 0.35f);

        float hw = TheatreConfig.HALL_WIDTH * 0.5f;
        float hd = TheatreConfig.HALL_DEPTH;
        float hh = TheatreConfig.HALL_HEIGHT;

        // Left, Right, Rear Walls & Ceiling
        Geometry leftWall = new Geometry("LeftWall", new Box(0.2f, hh * 0.5f, hd * 0.55f));
        leftWall.setMaterial(wallMat);
        leftWall.setLocalTranslation(-hw, hh * 0.5f, hd * 0.45f);

        Geometry rightWall = new Geometry("RightWall", new Box(0.2f, hh * 0.5f, hd * 0.55f));
        rightWall.setMaterial(wallMat);
        rightWall.setLocalTranslation(hw, hh * 0.5f, hd * 0.45f);

        Geometry rearWall = new Geometry("RearWall", new Box(hw, hh * 0.5f, 0.2f));
        rearWall.setMaterial(wallMat);
        rearWall.setLocalTranslation(0, hh * 0.5f, hd * 0.98f);

        Geometry ceiling = new Geometry("Ceiling", new Box(hw, 0.2f, hd * 0.55f));
        ceiling.setMaterial(ceilingMat);
        ceiling.setLocalTranslation(0, hh, hd * 0.45f);

        wallsRoot.attachChild(leftWall);
        wallsRoot.attachChild(rightWall);
        wallsRoot.attachChild(rearWall);
        wallsRoot.attachChild(ceiling);

        // Cluster of concentric red circular/ring acoustic panels on upper-left wall
        float[][] ringSpecs = {
                {5.8f, 6.2f, 1.35f, 0.14f},
                {5.8f, 6.2f, 0.80f, 0.10f},
                {8.4f, 7.1f, 1.05f, 0.12f},
                {8.4f, 7.1f, 0.58f, 0.08f},
                {10.9f, 5.6f, 1.50f, 0.15f},
                {10.9f, 5.6f, 0.92f, 0.10f},
                {13.4f, 6.8f, 0.95f, 0.11f},
                {7.0f, 4.6f, 0.72f, 0.09f}
        };
        for (int i = 0; i < ringSpecs.length; i++) {
            float z = ringSpecs[i][0];
            float y = ringSpecs[i][1];
            float outerR = ringSpecs[i][2];
            float tubeR = ringSpecs[i][3];

            Geometry ring = new Geometry("AcousticRing-" + i, new Torus(28, 12, tubeR, outerR));
            ring.setMaterial(ringRedMat);
            ring.setLocalRotation(new Quaternion().fromAngleAxis(FastMath.HALF_PI, Vector3f.UNIT_Y));
            ring.setLocalTranslation(-hw + 0.24f, y, z);
            wallsRoot.attachChild(ring);
        }

        // Wall-mounted black surround speakers along side/upper walls
        float[] speakerZs = {4.5f, 9.0f, 13.5f};
        for (float sz : speakerZs) {
            Geometry spkL = new Geometry("SpeakerL-" + sz, new Box(0.22f, 0.36f, 0.26f));
            spkL.setMaterial(speakerBlackMat);
            spkL.setLocalTranslation(-hw + 0.35f, 4.4f, sz);

            Geometry spkR = new Geometry("SpeakerR-" + sz, new Box(0.22f, 0.36f, 0.26f));
            spkR.setMaterial(speakerBlackMat);
            spkR.setLocalTranslation(hw - 0.35f, 4.4f, sz);
            wallsRoot.attachChild(spkL);
            wallsRoot.attachChild(spkR);
        }

        // Rear/upper metallic charcoal entry/exit door + subtle exit sign
        Geometry door = new Geometry("RearEntryDoor", new Box(1.1f, 1.5f, 0.08f));
        door.setMaterial(doorMetalMat);
        door.setLocalTranslation(hw * 0.45f, TheatreConfig.ROW_COUNT * TheatreConfig.STEP_HEIGHT + 1.2f, hd * 0.96f);
        wallsRoot.attachChild(door);

        Material exitSignMat = new Material(assetManager, "Common/MatDefs/Misc/Unshaded.j3md");
        exitSignMat.setColor("Color", new ColorRGBA(0.9f, 0.15f, 0.12f, 1f));
        Geometry exitSign = new Geometry("ExitSign", new Box(0.32f, 0.11f, 0.04f));
        exitSign.setMaterial(exitSignMat);
        exitSign.setLocalTranslation(hw * 0.45f, TheatreConfig.ROW_COUNT * TheatreConfig.STEP_HEIGHT + 2.95f, hd * 0.95f);
        wallsRoot.attachChild(exitSign);

        return wallsRoot;
    }

    private Material createLitMat(ColorRGBA color, float roughness) {
        Material mat = new Material(assetManager, "Common/MatDefs/Light/Lighting.j3md");
        mat.setBoolean("UseMaterialColors", true);
        mat.setColor("Diffuse", color);
        mat.setColor("Ambient", color.mult(0.4f));
        mat.setColor("Specular", ColorRGBA.White.mult(1.0f - roughness));
        mat.setFloat("Shininess", Math.max(4f, (1.0f - roughness) * 48f));
        return mat;
    }
}

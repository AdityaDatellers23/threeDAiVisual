"use strict";

import powerbi from "powerbi-visuals-api";
import { FormattingSettingsService } from "powerbi-visuals-utils-formattingmodel";
import "./../style/visual.less";

import VisualConstructorOptions = powerbi.extensibility.visual.VisualConstructorOptions;
import VisualUpdateOptions = powerbi.extensibility.visual.VisualUpdateOptions;
import IVisual = powerbi.extensibility.visual.IVisual;

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls";

export class Visual implements IVisual {
  private target: HTMLElement;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private controls!: OrbitControls;

  private bars: THREE.Mesh[] = [];

  // Axes & labels
  private axesGroup: THREE.Group | null = null;
  private labelSprites: THREE.Sprite[] = [];

  // 🔥 Hover helpers
  private raycaster = new THREE.Raycaster();
  private mouse = new THREE.Vector2();
  private hoveredBar: THREE.Mesh | null = null;

  private tooltip!: HTMLDivElement;

  constructor(options: VisualConstructorOptions) {
    this.target = options.element;

    this.initThree();
    this.initTooltip();
    this.addMouseEvents();
    this.animate();
  }

  // -------------------- INIT THREE --------------------
  private initThree(): void {
    const width = this.target.clientWidth || 300;
    const height = this.target.clientHeight || 300;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xffffff);

    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000);
    this.camera.position.set(14, 10, 18);
    this.camera.lookAt(0, 4, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.shadowMap.enabled = true;
    this.target.appendChild(this.renderer.domElement);

    // Controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(0, 5, 0);
    this.controls.minDistance = 6;
    this.controls.maxDistance = 40;
    this.controls.update();

    // Lights
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(10, 30, 15);
    dirLight.castShadow = true;
    this.scene.add(dirLight);

    this.scene.add(new THREE.AmbientLight(0x666666, 0.7));

    // Grid
    this.scene.add(new THREE.GridHelper(20, 20));

    // Base
    const base = new THREE.Mesh(new THREE.PlaneGeometry(20, 10), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    base.rotation.x = -Math.PI / 2;
    base.receiveShadow = true;
    this.scene.add(base);
  }

  // -------------------- TOOLTIP --------------------
  private initTooltip(): void {
    this.tooltip = document.createElement("div");
    this.tooltip.style.position = "absolute";
    this.tooltip.style.pointerEvents = "none";
    this.tooltip.style.background = "rgba(0,0,0,0.75)";
    this.tooltip.style.color = "#fff";
    this.tooltip.style.padding = "4px 8px";
    this.tooltip.style.borderRadius = "4px";
    this.tooltip.style.fontSize = "12px";
    this.tooltip.style.display = "none";
    this.target.appendChild(this.tooltip);
  }

  // -------------------- MOUSE EVENTS --------------------
  private addMouseEvents(): void {
    this.renderer.domElement.addEventListener("mousemove", (event) => {
      const rect = this.renderer.domElement.getBoundingClientRect();

      this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      this.checkHover(event.clientX - rect.left, event.clientY - rect.top);
    });
  }

  // -------------------- HOVER LOGIC --------------------
  private checkHover(x: number, y: number): void {
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const intersects = this.raycaster.intersectObjects(this.bars);

    if (intersects.length > 0) {
      const bar = intersects[0].object as THREE.Mesh;

      if (this.hoveredBar !== bar) {
        // reset previous
        if (this.hoveredBar) {
          (this.hoveredBar.material as THREE.MeshStandardMaterial).emissive.setHex(0x000000);
        }

        this.hoveredBar = bar;
        const mat = bar.material as THREE.MeshStandardMaterial;
        mat.emissive.setHex(0x444444);

        // tooltip
        this.tooltip.innerText = `Value: ${bar.userData.value}`;
        this.tooltip.style.display = "block";
      }

      this.tooltip.style.left = x + 10 + "px";
      this.tooltip.style.top = y + 10 + "px";
    } else {
      if (this.hoveredBar) {
        (this.hoveredBar.material as THREE.MeshStandardMaterial).emissive.setHex(0x000000);
        this.hoveredBar = null;
      }
      this.tooltip.style.display = "none";
    }
  }

  // -------------------- CREATE BARS --------------------
  private createBars(data: number[], categories?: string[]): void {
    // remove old bars
    this.bars.forEach((bar) => this.scene.remove(bar));
    this.bars = [];

    // remove previous axes/labels
    if (this.axesGroup) {
      this.scene.remove(this.axesGroup);
      this.axesGroup = null;
    }
    this.labelSprites.forEach((s) => this.scene.remove(s));
    this.labelSprites = [];

    if (!data.length) return;

    const maxValue = Math.max(...data);
    const maxBarHeight = 8;
    const minBarHeight = 0.8;
    const spacing = 1.9;

    const startX = -(data.length - 1) * spacing * 0.5;

    data.forEach((value, i) => {
      const height = Math.max((value / maxValue) * maxBarHeight, minBarHeight);

      const geometry = new THREE.BoxGeometry(0.9, height, 0.9);
      geometry.translate(0, height / 2, 0);

      const material = new THREE.MeshStandardMaterial({
        color: new THREE.Color().setHSL((value / maxValue) * 0.6, 0.8, 0.45),
        roughness: 0.45,
        metalness: 0.15,
      });

      const bar = new THREE.Mesh(geometry, material);
      bar.castShadow = true;
      bar.userData.value = value;

      bar.position.set(startX + i * spacing, 0.01, 0);

      this.scene.add(bar);
      this.bars.push(bar);
    });

    // create axes and labels using data extent and categories if provided
    this.createAxes(maxValue, maxBarHeight, startX, spacing, data.length, categories);
  }

  // -------------------- TEXT & AXES HELPERS --------------------
  private makeTextSprite(text: string, color = "#000", fontSize = 80): THREE.Sprite {
    const canvas = document.createElement("canvas");
    const size = 256;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = color;
    ctx.font = `${fontSize}px Arial`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // draw a thin white stroke behind the text for high contrast on any background
    // ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = Math.max(2, Math.floor(fontSize / 12));
    ctx.strokeText(text, size / 2, size / 2);
    ctx.fillText(text, size / 2, size / 2);

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({ map: texture, transparent: true });
    // render labels above geometry so they're always legible
    mat.depthTest = false;
    mat.depthWrite = false;
    mat.opacity = 1;
    const sprite = new THREE.Sprite(mat);
    // render on top
    sprite.renderOrder = 999;
    // scale sprite roughly by text length
    const scale = Math.max(0.5, (text.length * fontSize) / 120);
    sprite.scale.set(scale, scale * 0.4, 1);
    return sprite;
  }

  private createAxes(maxValue: number, maxBarHeight: number, startX: number, spacing: number, count: number, categories?: string[]) {
    const group = new THREE.Group();

    const endX = startX + (count - 1) * spacing;
    const pad = spacing * 0.6;

    // X axis line
    const xPoints = [new THREE.Vector3(startX - pad, 0, 0), new THREE.Vector3(endX + pad, 0, 0)];
    const xGeo = new THREE.BufferGeometry().setFromPoints(xPoints);
    const axisMat = new THREE.LineBasicMaterial({ color: 0x000000 });
    const xAxis = new THREE.Line(xGeo, axisMat);
    group.add(xAxis);

    // Y axis line (placed to left of first bar)
    const yX = startX - spacing * 0.9;
    const yTop = maxBarHeight + 1.0;
    const yPoints = [new THREE.Vector3(yX, 0, 0), new THREE.Vector3(yX, yTop, 0)];
    const yGeo = new THREE.BufferGeometry().setFromPoints(yPoints);
    const yAxis = new THREE.Line(yGeo, axisMat);
    group.add(yAxis);

    // Z axis (depth)
    const zPoints = [new THREE.Vector3(endX + pad, 0, -1.5), new THREE.Vector3(endX + pad, 0, 1.5)];
    const zGeo = new THREE.BufferGeometry().setFromPoints(zPoints);
    const zAxis = new THREE.Line(zGeo, axisMat);
    group.add(zAxis);

    // Y ticks and numeric labels
    const tickCount = 5;
    for (let i = 0; i <= tickCount; i++) {
      const t = i / tickCount;
      const y = t * maxBarHeight;
      const tickPoints = [new THREE.Vector3(yX - 0.2, y, 0), new THREE.Vector3(yX + 0.2, y, 0)];
      const tickGeo = new THREE.BufferGeometry().setFromPoints(tickPoints);
      const tick = new THREE.Line(tickGeo, axisMat);
      group.add(tick);

      const label = this.makeTextSprite((t * maxValue).toFixed(0), "#000", 40);
      // push slightly out in X and Z so labels are clearly readable and not occluded
      label.position.set(yX - 1.2, y, 0.2);
      this.labelSprites.push(label);
      group.add(label);
    }

    // X category labels below each bar
    if (categories && categories.length) {
      for (let i = 0; i < categories.length; i++) {
        const x = startX + i * spacing;
        const label = this.makeTextSprite(String(categories[i]), "#000", 28);
        // place above plane so labels are visible and not below grid
        label.position.set(x, 0.25, 0.2);
        this.labelSprites.push(label);
        group.add(label);
      }
    }

    // Axis titles
    const xTitle = this.makeTextSprite("Category", "#000", 36);
    xTitle.position.set((startX + endX) / 2, 0.6, 0.2);
    this.labelSprites.push(xTitle);
    group.add(xTitle);

    const yTitle = this.makeTextSprite("Value", "#000", 36);
    yTitle.position.set(yX - 1.2, yTop + 0.6, 0.2);
    this.labelSprites.push(yTitle);
    group.add(yTitle);

    this.axesGroup = group;
    this.scene.add(group);
  }

  // -------------------- ANIMATE --------------------
  private animate = (): void => {
    requestAnimationFrame(this.animate);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  // -------------------- POWER BI UPDATE --------------------
  public update(options: VisualUpdateOptions): void {
    const width = options.viewport.width || 300;
    const height = options.viewport.height || 300;

    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    const dataValues: number[] = [];
    const categories: string[] = [];
    const categorical = options.dataViews?.[0]?.categorical;

    // measure values
    categorical?.values?.[0]?.values.forEach((val) => {
      const num = Number(val);
      if (!isNaN(num) && num > 0) dataValues.push(num);
    });

    // category labels (if provided)
    categorical?.categories?.[0]?.values?.forEach((c) => categories.push(String(c)));

    this.createBars(dataValues, categories);
  }
}

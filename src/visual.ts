"use strict";

import powerbi from "powerbi-visuals-api";
import "./../style/visual.less";

import VisualConstructorOptions = powerbi.extensibility.visual.VisualConstructorOptions;
import VisualUpdateOptions = powerbi.extensibility.visual.VisualUpdateOptions;
import IVisual = powerbi.extensibility.visual.IVisual;

import * as THREE from "three";
import { OrbitControls } from "three-stdlib";
import { GLTFLoader } from "three-stdlib";

export class Visual implements IVisual {
  private target: HTMLElement;

  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private controls!: OrbitControls;

  private model: THREE.Object3D | null = null;

  // 🔥 Interaction
  private raycaster = new THREE.Raycaster();
  private mouse = new THREE.Vector2();
  private hoveredObject: THREE.Mesh | null = null;

  private tooltip!: HTMLDivElement;
  private addButton!: HTMLButtonElement;
  private deleteButton!: HTMLButtonElement;

  private fileInput!: HTMLInputElement;

  // 🔗 Replace with your Azure Blob / CDN URL
  private modelUrl = "https://cdn.jsdelivr.net/gh/AdityaDatellers23/3d-models@main/city_pack_7.glb";

  constructor(options: VisualConstructorOptions) {
    this.target = options.element;

    this.initThree();
    this.initTooltip();
    this.createAddButton();
    this.createDeleteButton();
    this.addMouseEvents();
    // this.loadModel();
    this.animate();
    this.createFileInput();
  }

  // -------------------- THREE INIT --------------------
  private initThree(): void {
    const width = this.target.clientWidth || 300;
    const height = this.target.clientHeight || 300;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf4f6f8);

    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 1000);
    this.camera.position.set(20, 12, 20);
    this.camera.lookAt(0, 2, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
    });

    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.shadowMap.enabled = true;

    this.target.appendChild(this.renderer.domElement);

    // Controls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.5;
    this.controls.maxDistance = 100000;
    this.controls.target.set(0, 4, 0);
    this.controls.update();

    // Lights
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.4);
    dirLight.position.set(20, 30, 10);
    dirLight.castShadow = true;

    const fillLight = new THREE.DirectionalLight(0xffffff, 0.6);
    fillLight.position.set(-20, 15, -10);

    const ambLight = new THREE.AmbientLight(0xffffff, 0.5);

    this.scene.add(dirLight, fillLight, ambLight);

    // Ground (optional but recommended)
    // const ground = new THREE.Mesh(
    //   new THREE.PlaneGeometry(200, 200),
    //   new THREE.MeshStandardMaterial({
    //     color: 0xeaeaea,
    //     roughness: 0.8,
    //     metalness: 0,
    //   })
    // );
    // ground.rotation.x = -Math.PI / 2;
    // ground.position.y = -0.01;
    // ground.receiveShadow = true;
    // this.scene.add(ground);
  }

  private fitCameraToObject(object: THREE.Object3D, offset = 1.25) {
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    const maxDim = Math.max(size.x, size.y, size.z);
    const fov = this.camera.fov * (Math.PI / 180);
    let cameraZ = Math.abs(maxDim / 2 / Math.tan(fov / 2));
    cameraZ *= offset;

    this.camera.position.set(center.x, center.y + maxDim * 0.6, cameraZ);
    this.camera.near = maxDim / 100;
    this.camera.far = maxDim * 100;
    this.camera.updateProjectionMatrix();

    this.controls.target.copy(center);
    this.controls.update();
  }

  // -------------------- LOAD MODEL --------------------
  // private loadModel(): void {
  //   if (this.model) return;

  //   const loader = new GLTFLoader();

  //   loader.load(
  //     this.modelUrl,
  //     (gltf) => {
  //       this.model = gltf.scene;

  //       // 🔹 Compute bounding box
  //       const box = new THREE.Box3().setFromObject(this.model);
  //       const size = new THREE.Vector3();
  //       box.getSize(size);
  //       const center = new THREE.Vector3();
  //       box.getCenter(center);

  //       // 🔹 Normalize scale (VERY IMPORTANT)
  //       const maxDim = Math.max(size.x, size.y, size.z);
  //       const scale = 8 / maxDim; // 🔥 change 8 → bigger/smaller
  //       this.model.scale.setScalar(scale);

  //       // 🔹 Center model

  //       this.model.position.set(-center.x * scale, -center.y * scale, -center.z * scale);

  //       // 🔼 Move model upward (fix bottom alignment)
  //       this.model.position.y += 3; // try 3 → 5 → 8 depending on model

  //       // 🔹 Enable shadows & hover
  //       this.model.traverse((obj: any) => {
  //         if (obj.isMesh) {
  //           obj.castShadow = true;
  //           obj.receiveShadow = true;
  //           const mat = obj.material as THREE.MeshStandardMaterial | any;
  //           if (mat?.color) {
  //             obj.userData.originalColor = mat.color.clone();
  //           }
  //           // Save original emissive so hover highlight can be restored
  //           if (mat?.emissive) {
  //             obj.userData.originalEmissive = mat.emissive.clone();
  //             obj.userData.originalEmissiveIntensity = mat.emissiveIntensity ?? 1;
  //           } else {
  //             obj.userData.originalEmissive = new THREE.Color(0x000000);
  //             obj.userData.originalEmissiveIntensity = 0;
  //           }
  //         }
  //       });

  //       this.scene.add(this.model);
  //       this.fitCameraToObject(this.model);

  //       // 🔹 Move camera nicely
  //       this.camera.position.set(12, 10, 12);
  //       this.controls.target.set(0, 2, 0);
  //       this.controls.update();
  //     },
  //     undefined,
  //     (err) => console.error("❌ Model load error", err)
  //   );
  // }
  private loadModelFromFile(file: File): void {
    const reader = new FileReader();

    reader.onload = () => {
      const arrayBuffer = reader.result as ArrayBuffer;

      const loader = new GLTFLoader();
      loader.parse(
        arrayBuffer,
        "",
        (gltf) => {
          // remove old model
          if (this.model) {
            this.scene.remove(this.model);
          }

          this.model = gltf.scene;
          this.scene.add(this.model);

          this.normalizeAndCenterModel(this.model);
          this.fitCameraToObject(this.model);
        },
        (err) => console.error("❌ Local model load error", err)
      );
    };

    reader.readAsArrayBuffer(file);
  }
  private normalizeAndCenterModel(model: THREE.Object3D): void {
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    const maxDim = Math.max(size.x, size.y, size.z);
    const scale = 8 / maxDim;

    model.scale.setScalar(scale);
    model.position.set(-center.x * scale, -center.y * scale, -center.z * scale);

    model.position.y += 3;

    model.traverse((obj: any) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
  }

  // -------------------- TOOLTIP --------------------
  private initTooltip(): void {
    this.tooltip = document.createElement("div");
    this.tooltip.style.position = "absolute";
    this.tooltip.style.pointerEvents = "none";
    this.tooltip.style.background = "rgba(0,0,0,0.75)";
    this.tooltip.style.color = "#fff";
    this.tooltip.style.padding = "6px 10px";
    this.tooltip.style.borderRadius = "4px";
    this.tooltip.style.fontSize = "12px";
    this.tooltip.style.display = "none";
    this.target.appendChild(this.tooltip);
  }

  // -------------------- MOUSE EVENTS --------------------
  private addMouseEvents(): void {
    const canvas = this.renderer.domElement;

    canvas.addEventListener("mousemove", (event) => {
      const rect = canvas.getBoundingClientRect();

      this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      this.handleHover(event.clientX - rect.left, event.clientY - rect.top);
    });

    // ✅ CLICK EVENT
    canvas.addEventListener("click", () => {
      this.handleClick();
    });
  }

  private handleClick(): void {
    if (!this.model) return;

    this.raycaster.setFromCamera(this.mouse, this.camera);
    const intersects = this.raycaster.intersectObjects(this.model.children, true);

    if (intersects.length === 0) {
      console.log("❌ Clicked empty space");
      return;
    }

    const clickedMesh = intersects[0].object as THREE.Mesh;

    // 🔹 Find parent building (optional but useful)
    let building: THREE.Object3D = clickedMesh;
    while (building.parent && building.parent !== this.model) {
      building = building.parent;
    }

    // 🔥 TEST CONSOLE OUTPUT
    console.log("🏢 Building clicked:");
    console.log("Mesh name:", clickedMesh.name || "Unnamed Mesh");
    console.log("Building group:", building.name || "Unnamed Group");
    console.log("UUID:", clickedMesh.uuid);
  }

  // -------------------- HOVER LOGIC --------------------
  private handleHover(x: number, y: number): void {
    if (!this.model) return;

    this.raycaster.setFromCamera(this.mouse, this.camera);
    const intersects = this.raycaster.intersectObjects(this.model.children, true);

    if (intersects.length > 0) {
      const mesh = intersects[0].object as THREE.Mesh;

      if (this.hoveredObject !== mesh) {
        this.resetHover();

        this.hoveredObject = mesh;
        const hMat = mesh.material as THREE.MeshStandardMaterial | any;
        // apply light gray emissive for visible highlight
        if (hMat?.emissive) {
          hMat.emissive.setHex(0xb8b8b8);
          hMat.emissiveIntensity = 0.9;
        } else if (hMat?.color) {
          // fallback: slightly brighten the base color
          try {
            hMat.color.offsetHSL(0, 0, 0.25);
          } catch (e) {
            // ignore
          }
        }

        this.tooltip.innerText = `Object: ${mesh.name}`;
        this.tooltip.style.display = "block";
      }

      this.tooltip.style.left = x + 12 + "px";
      this.tooltip.style.top = y + 12 + "px";
    } else {
      this.resetHover();
    }
  }

  private resetHover(): void {
    if (this.hoveredObject) {
      const mat = this.hoveredObject.material as THREE.MeshStandardMaterial | any;
      if (mat?.emissive && this.hoveredObject.userData.originalEmissive) {
        mat.emissive.copy(this.hoveredObject.userData.originalEmissive);
        mat.emissiveIntensity = this.hoveredObject.userData.originalEmissiveIntensity ?? 1;
      } else if (mat?.color && this.hoveredObject.userData.originalColor) {
        mat.color.copy(this.hoveredObject.userData.originalColor);
      } else if (mat?.emissive) {
        mat.emissive.setHex(0x000000);
      }
      this.hoveredObject = null;
    }
    this.tooltip.style.display = "none";
  }

  // -------------------- ANIMATE --------------------
  private animate = (): void => {
    requestAnimationFrame(this.animate);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  // -------------------- PLUS BUTTON --------------------
  private createAddButton(): void {
    this.addButton = document.createElement("button");
    this.addButton.innerText = "+";

    // Styling
    Object.assign(this.addButton.style, {
      position: "absolute",
      right: "12px",
      bottom: "12px",
      width: "40px",
      height: "40px",
      borderRadius: "50%",
      border: "none",
      background: "#2f80ed",
      color: "#fff",
      fontSize: "24px",
      fontWeight: "bold",
      cursor: "pointer",
      boxShadow: "0 4px 10px rgba(0,0,0,0.3)",
      zIndex: "10",
    });

    // Hover effect
    this.addButton.onmouseenter = () => {
      this.addButton.style.background = "#1c6dd0";
    };
    this.addButton.onmouseleave = () => {
      this.addButton.style.background = "#2f80ed";
    };

    // Click handler (TEST)
    this.addButton.onclick = () => {
      this.fileInput.click();
    };

    // IMPORTANT: target must be position: relative
    this.target.style.position = "relative";

    this.target.appendChild(this.addButton);
  }

  private createDeleteButton(): void {
    this.deleteButton = document.createElement("button");
    this.deleteButton.innerText = "🗑";

    Object.assign(this.deleteButton.style, {
      position: "absolute",
      right: "60px", // 👈 beside + button
      bottom: "12px",
      width: "40px",
      height: "40px",
      borderRadius: "50%",
      border: "none",
      background: "#eb5757",
      color: "#fff",
      fontSize: "18px",
      cursor: "pointer",
      boxShadow: "0 4px 10px rgba(0,0,0,0.3)",
      zIndex: "10",
    });

    // Hover
    this.deleteButton.onmouseenter = () => {
      this.deleteButton.style.background = "#d64545";
    };
    this.deleteButton.onmouseleave = () => {
      this.deleteButton.style.background = "#eb5757";
    };

    // Click → delete model
    this.deleteButton.onclick = () => {
      this.deleteModel();
    };

    this.target.appendChild(this.deleteButton);
  }

  private deleteModel(): void {
    if (!this.model) return;

    this.scene.remove(this.model);

    // dispose meshes & materials (avoid memory leaks)
    this.model.traverse((obj: any) => {
      if (obj.isMesh) {
        obj.geometry?.dispose();

        if (Array.isArray(obj.material)) {
          obj.material.forEach((m: any) => m.dispose());
        } else {
          obj.material?.dispose();
        }
      }
    });

    this.model = null;
    this.hoveredObject = null;

    console.log("🗑 Model deleted");
  }

  private createFileInput(): void {
    this.fileInput = document.createElement("input");
    this.fileInput.type = "file";
    this.fileInput.accept = ".glb,.gltf";
    this.fileInput.style.display = "none";

    this.fileInput.onchange = (e: any) => {
      const file = e.target.files?.[0];
      if (!file) return;

      this.loadModelFromFile(file);
    };

    this.target.appendChild(this.fileInput);
  }

  // -------------------- POWER BI UPDATE --------------------
  public update(options: VisualUpdateOptions): void {
    const width = options.viewport.width || 300;
    const height = options.viewport.height || 300;

    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    // 🔑 KPI → Model mapping (example)
    const categorical = options.dataViews?.[0]?.categorical;
    const categories = categorical?.categories?.[0]?.values || [];
    const values = categorical?.values?.[0]?.values || [];

    if (!this.model) return;

    categories.forEach((cat: any, i: number) => {
      const kpiValue = Number(values[i]);

      this.model?.traverse((obj: any) => {
        if (obj.name === String(cat) && obj.isMesh) {
          const mat = obj.material as THREE.MeshStandardMaterial;
          mat.color.set(kpiValue > 80 ? "#ff4d4f" : kpiValue > 50 ? "#faad14" : "#52c41a");
        }
      });
    });
  }
}

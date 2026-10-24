import { loadShadersFromURLS, buildProgramFromSources, setupWebGL } from "../../libs/utils.js";
import { vec2, vec4, flatten } from "../../libs/MV.js";

/** @type {HTMLCanvasElement} */
var canvas;
var posBuffer, colorBuffer;

var buffer2;
var u_center, u_scale, u_world_half_width,u_colors, u_positions, u_count, u_distance_type, u_borders;
var point_u_center, point_u_scale, point_u_whw;
/** @type {WebGL2RenderingContext} */
let gl;

let program, point_program;
let quad_vao;  // the quad covering the whole viewport
let point_vao; //the points 

// The scene lives in its own coordinate system, unrelated to both pixels
// and clip space: an arbitrary choice of units, fixed for the life of the
// application. WORLD_HALF_WIDTH says how much of it is visible across the
// canvas at the default zoom -- from -10 to 10 rather than the -1 to 1 of
// clip space, precisely so the two are never confused with one another.

const WORLD_HALF_WIDTH = 10.0;
const DRIFT_SPEED = 0.25;
const MAX_SITES  = 20;
const positions = [];
const colors = [];
const velocities = [];
let drifting = false; // used in drifting sites option

var count = 1;

var center = [0.0, 0.0];
let scale = 1.0;
var borders = false;
var distance_calc = 1;

let funny_mode = false;
let frame_counter = 0;
const funny_mode_update_interval = 10;


function euclid_dist(p1, p2) {
    let dx = p2[0] - p1[0];
    let dy = p2[1] - p1[1];
    return Math.sqrt(dx * dx + dy * dy);
}

//Function for the colors of the squares:
function random_color() {
    return vec4(Math.random(), Math.random(), Math.random(), 1.0);
}

// Pixels to world coords
function to_world(x, y) {
    const nx = (x / canvas.width) * 2 - 1;
    const ny = 1 - (y / canvas.height) * 2;
    return vec2(
        nx * WORLD_HALF_WIDTH * scale + center[0],
        ny * WORLD_HALF_WIDTH * scale + center[1]
    );
}

// Move the view by (dx, dy) screen pixels. However zoomed in the view is,
// dragging must feel the same: the content under the pointer at the start
// of the drag should still be under the pointer at the end of it. The
// width of the world currently visible is 2 * WORLD_HALF_WIDTH * scale,
// spread over canvas.width pixels, so that ratio is how many world units
// one screen pixel is worth right now.
function pan(dx, dy) {
    const world_units_per_pixel = (2 * WORLD_HALF_WIDTH * scale) / canvas.width;
    center[0] -= dx * world_units_per_pixel;
    center[1] += dy * world_units_per_pixel;
}

// Only the triangle just completed - the last three vertices - is new; it
// is written at the byte offset where it starts, leaving the rest of the
// buffer, already holding every earlier triangle, untouched.
function update_buffers() {
    const posOffset = (positions.length - 3) * 2 * 4;
    const colorOffset = (colors.length - 3) * 4 * 4;

    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, posOffset, flatten(positions.slice(-3)));
    gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, colorOffset, flatten(colors.slice(-3)));
}

function setup_zoom() {
    // On the canvas, not the window: the wheel gesture must not also
    // scroll the page. { passive: false } is required for preventDefault()
    // to have any effect on a wheel listener -- browsers assume wheel
    // listeners are passive (cannot cancel the default scroll) unless told
    // otherwise.
    canvas.addEventListener("wheel", (event) => {
        event.preventDefault();
        scale = Math.min(4.0, Math.max(0.2, scale * (1 + event.deltaY / 1000)));
    }, { passive: false });
}

//
// ---------------------------------------------------------------------------
// Input. The event listeners are already set up in setup_input(); fill in
// these functions. Mouse positions are in canvas pixels, with (0, 0) at the
// top-left corner and y growing downwards.
// ---------------------------------------------------------------------------

// LMS button flags
let is_press = false;
let is_dragging = false;
let down_pos = null;
let last_mouse_pos = null;
let dragged_point_index = -1;
let curr_mouse_pixel = [0, 0];


function on_mouse_down(x, y) {
    is_press = true;
    is_dragging = false;
    down_pos = [x, y];
    last_mouse_pos = [x, y];
    dragged_point_index = -1;

    const world_click = to_world(x, y);
    const threshold = 0.3 * scale;

    for (let i = 0; i < positions.length; i++) {
        const site = positions[i];
        const dist = Math.hypot(site[0] - world_click[0], site[1] - world_click[1]);
        if (dist < threshold) { // mouse down near enough to an existing site
            dragged_point_index = i;
            break;
        }
    }
}


function on_mouse_move(x, y) {
    curr_mouse_pixel = [x, y];
    if (!is_press || !last_mouse_pos) return;
    

    if (!is_dragging) {
        if (Math.hypot(x - down_pos[0], y - down_pos[1]) > 4) {
            is_dragging = true;
        } else {
            return;
        }
    }

    if (dragged_point_index !== -1) {
        positions[dragged_point_index] = to_world(x, y);

        gl.bindBuffer(gl.ARRAY_BUFFER, buffer2);
        gl.bufferData(gl.ARRAY_BUFFER, flatten(positions), gl.STATIC_DRAW);
        return;
    }


    const dx = x - last_mouse_pos[0];
    const dy = y - last_mouse_pos[1];

    pan(dx, dy);
    last_mouse_pos = [x, y];
}

function on_mouse_up(x, y) {
    if (!is_press) return;
    is_press = false;

    if (is_dragging || dragged_point_index !== -1) {
        is_dragging = false;
        down_pos = null;
        last_mouse_pos = null;
        dragged_point_index = -1;
        return;
    }
    
    if (positions.length < MAX_SITES) {
        positions.push(to_world(x, y));
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer2);
        gl.bufferData(gl.ARRAY_BUFFER, flatten(positions), gl.STATIC_DRAW);
        colors.push(random_color());
        count++;

        velocities.push([
            (Math.random() - 0.5) * DRIFT_SPEED, // v_x
            (Math.random() - 0.5) * DRIFT_SPEED // v_y
        ]);
    }


  
}

// dy > 0 when the wheel is scrolled down (towards the user)
function on_wheel(x, y, dy) {
}

function on_key(key) {
    switch (key) {
        case '1':       // Euclidean distance
            distance_calc = 1;
            break;
        case '2':       // Manhattan distance
            distance_calc = 2;
            break;
        case '3':       // Chebyshev distance
            distance_calc = 3;
            break;
        case 'b':       // toggle cell borders
            borders = !borders;
            break;
        case 'd':
            drifting = !drifting;
            break;
        case 'e':
            funny_mode = !funny_mode;
            break;
        case 'l':   // toggle legend
            const menu = document.getElementById("help-menu");
            if (menu) {
                menu.style.display = (menu.style.display === "none") ? "block" : "none";
            }
            break;
        case 'x':       // remove the site under the pointer
            if (positions.length === 0) break;

            const world_cursor = to_world(curr_mouse_pixel[0], curr_mouse_pixel[1]);
            let closest_index = -1;
            let min_distance = 10e5;

            for (let i = 0; i < positions.length; i++) {
                const site = positions[i];
                const dist = euclid_dist(site, world_cursor);
                if (dist < min_distance) {
                    min_distance = dist;
                    closest_index = i;
                }
            }

            positions.splice(closest_index, 1);
            colors.splice(closest_index, 1);
            velocities.splice(closest_index, 1);

            gl.bindBuffer(gl.ARRAY_BUFFER, buffer2);
            gl.bufferData(gl.ARRAY_BUFFER, flatten(positions), gl.STATIC_DRAW);
            break;
        case 'm':       /* switch rendering technique / split view (not implemented <:^( */
        
            break;
    }
}


// ---------------------------------------------------------------------------

function resize() {
    // Match the canvas' drawing buffer to the size it is shown at, and
    // draw over all of it
    canvas.width = window.innerWidth ;
    canvas.height = window.innerHeight;
    gl.viewport(0, 0, canvas.width, canvas.height);
}

function setup_input() {
    canvas.addEventListener("mousedown", (event) => on_mouse_down(event.offsetX, event.offsetY));
    canvas.addEventListener("mousemove", (event) => on_mouse_move(event.offsetX, event.offsetY));
    window.addEventListener("mouseup", (event) => on_mouse_up(event.offsetX, event.offsetY));
    canvas.addEventListener("wheel", (event) => {
        on_wheel(event.offsetX, event.offsetY, event.deltaY);
    });
    window.addEventListener("keydown", (event) => on_key(event.key, event));
}

function setup(shaders) {
    canvas = document.getElementById("gl-canvas");
    gl = setupWebGL(canvas);

    program = buildProgramFromSources(gl, shaders["quad.vert"], shaders["quad.frag"]);

    //program for the points
    point_program = buildProgramFromSources(gl, shaders["point.vert"], shaders["point.frag"]);

    u_center = gl.getUniformLocation(program, "u_center");
    u_scale = gl.getUniformLocation(program, "u_scale");
    u_world_half_width = gl.getUniformLocation(program, "u_world_half_width");
    u_colors = gl.getUniformLocation(program,"u_colors");
    u_positions = gl.getUniformLocation(program, "u_positions");
    u_count = gl.getUniformLocation(program, "u_count");

    point_u_center = gl.getUniformLocation(point_program,"u_center");
    point_u_scale = gl.getUniformLocation(point_program,"u_scale");
    point_u_whw = gl.getUniformLocation(point_program,"u_world_half_width");

    posBuffer = gl.createBuffer();
    colorBuffer = gl.createBuffer();

    u_distance_type = gl.getUniformLocation(program, "u_distance_type");
    u_borders = gl.getUniformLocation(program, "u_borders");



    // A quad covering the whole viewport, as two triangles: its corners are
    // the corners of clip space, from (-1, -1) to (1, 1)
    const corners = new Float32Array([
        -1, -1,     1, -1,     1, 1,       // first triangle
        -1, -1,     1, 1,     -1, 1,       // second triangle
    ]);

    quad_vao = gl.createVertexArray();
    gl.bindVertexArray(quad_vao);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);

    const a_position = gl.getAttribLocation(program, "a_position");
    gl.vertexAttribPointer(a_position, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(a_position);

    //point handling
    point_vao = gl.createVertexArray();
    gl.bindVertexArray(point_vao);

    buffer2 = gl.createBuffer();
    gl.bindVertexArray(point_vao);

    gl.bindBuffer(gl.ARRAY_BUFFER,buffer2);

    gl.bufferData(gl.ARRAY_BUFFER, flatten(positions),gl.STATIC_DRAW);

    const a_position2 = gl.getAttribLocation(point_program, "a_position");
    gl.vertexAttribPointer(a_position2, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(a_position2);


    gl.bindVertexArray(null);

    resize();
    window.addEventListener("resize", resize);
    setup_input();
    setup_zoom();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.0, 0.0, 0.0, 1.0);

    window.requestAnimationFrame(animate);
}

function animate(timestamp) {
    window.requestAnimationFrame(animate);

    // drifting sites
    if (drifting && positions.length > 0) {
        const half_span = WORLD_HALF_WIDTH * scale;
        const x_min = center[0] - half_span;
        const x_max = center[0] + half_span;
        const y_min = center[1] - half_span;
        const y_max = center[1] + half_span;

        for (let i = 0; i < positions.length; i++) {
            positions[i][0] += velocities[i][0];
            positions[i][1] += velocities[i][1];

            // Bounce off x bounds 
            if (positions[i][0] <= x_min) {
                positions[i][0] = x_min;
                velocities[i][0] *= -1;
            } else if (positions[i][0] >= x_max) {
                positions[i][0] = x_max;
                velocities[i][0] *= -1;
            }

            // Bounce off y bounds
            if (positions[i][1] <= y_min) {
                positions[i][1] = y_min;
                velocities[i][1] *= -1;
            } else if (positions[i][1] >= y_max) {
                positions[i][1] = y_max;
                velocities[i][1] *= -1;
            }
        } 
        // update buffer every frame
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer2);
        gl.bufferData(gl.ARRAY_BUFFER, flatten(positions), gl.STATIC_DRAW); 
    }

    if (funny_mode && colors.length > 0) {
        frame_counter++;
        if (frame_counter >= funny_mode_update_interval) {
            frame_counter = 0;
            for (let i = 0; i < colors.length; i++) {
                colors[i] = random_color();
            }
        }
    }

    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindVertexArray(quad_vao);
    gl.useProgram(program);

    gl.uniform2fv(u_center, center);
    gl.uniform1f(u_scale, scale);
    gl.uniform1f(u_world_half_width, WORLD_HALF_WIDTH);
    gl.uniform2fv(u_positions, flatten(positions));
    gl.uniform4fv(u_colors, flatten(colors));
    gl.uniform1i(u_count, positions.length);
    gl.uniform1i(u_distance_type, distance_calc);
    gl.uniform1i(u_borders, borders ? 1 : 0);

    gl.drawArrays(gl.TRIANGLES, 0, 6);

    gl.useProgram(point_program);
    gl.uniform2fv(point_u_center, center);
    gl.uniform1f(point_u_scale, scale);
    gl.uniform1f(point_u_whw, WORLD_HALF_WIDTH);

    gl.bindVertexArray(point_vao);
    gl.drawArrays(gl.POINTS, 0, positions.length);

    gl.bindVertexArray(null);
    gl.useProgram(null);
}

loadShadersFromURLS(["quad.vert", "quad.frag","point.frag","point.vert"]).then(shaders => setup(shaders));
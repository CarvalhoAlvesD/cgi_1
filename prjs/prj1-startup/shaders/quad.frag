#version 300 es

precision highp float;
const int MAX_SITES = 60; 
out vec4 color;
in vec2 v_position;

uniform vec2 u_positions[MAX_SITES];
uniform vec4 u_colors[MAX_SITES];
uniform int u_count;
uniform int u_distance_type;
uniform int u_borders;

float get_distance(vec2 p1, vec2 p2, int metric) {
    float dx = p2.x - p1.x;
    float dy = p2.y - p1.y;

    switch (metric) {
        case 1: return sqrt(dx * dx + dy * dy); // euclid
        case 2: return abs(dx) + abs(dy); // manhattan
        case 3: return max(abs(dx), abs(dy)); // chebyshev
    }
}

void main() {
   int best_1 = -1;
   int best_2 = -1;
   float dist_1 = 1e8;
   float dist_2 = 1e8;
   for (int i = 0; i < u_count; i++){
        float current = get_distance(v_position, u_positions[i], u_distance_type);

        if (current < dist_1) {
            dist_2 = dist_1;
            best_2 = best_1;
            dist_1 = current;
            best_1 = i;
        } else if (current < dist_2) {
            dist_2 = current;
            best_2 = i;
        }
   }


    if (best_1 == -1){
        color = vec4(0.0f, 0.08f, 1.0f, 1.0f);
    }else {
        if (u_borders == 1 && best_2 != -1 && (dist_2 - dist_1) < 0.05) {
            color = vec4(1.0f, 1.0f, 1.0f, 0.84f);
        } else {
            color = u_colors[best_1];
        }
    }
    
}



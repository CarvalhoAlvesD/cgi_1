#version 300 es


precision highp float;
const int MAX_SITES = 60; 
out vec4 color;
in vec2 v_position;

uniform vec2 u_positions[MAX_SITES];
uniform vec4 u_colors[MAX_SITES];
uniform int u_count;
uniform int u_distance_type;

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
   int best = -1;
   float closest_distance = 600000.;
   for (int i = 0; i < u_count; i++){
        float current = get_distance(v_position, u_positions[i], u_distance_type);

        if ( current < closest_distance){
            closest_distance = current;
            best = i;
        }
    
   }
    if (best == -1){
        color = vec4(0.0f, 0.08f, 1.0f, 1.0f);
    }else {
        color = u_colors[best];
    }
    
}


